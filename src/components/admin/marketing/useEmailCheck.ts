// Email marketing (docs/email-marketing-ses 2.10): the Email check's data for a page.
// The local rules (features/email-builder/emailCheck.ts) run on every change, 400 ms after
// the typing stops. The server part (the render's warnings and size, and which inserted
// jobs closed) runs only while the panel is open, and is cached until the document, subject
// or preheader changes. It only reads: nothing is blocked.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { TEditorConfiguration } from "@/features/email-builder/documents/editor/core";
import { checkEmail, issueCounts, jobLinksIn, type Issue, type IssueCounts } from "@/features/email-builder/emailCheck";
import { describeMarketingError } from "./marketingText";

export const CHECK_DEBOUNCE_MS = 400;

const documentIds = new WeakMap<object, number>();
let nextDocumentId = 1;

/** A number per document object: the editor makes a new object on every change. */
function documentKey(document: object): number {
  let id = documentIds.get(document);
  if (!id) {
    id = nextDocumentId++;
    documentIds.set(document, id);
  }
  return id;
}

/** The job links in `document` that closed (POST /jobs/status), cached per set of links. */
export function useClosedJobs(document: TEditorConfiguration | undefined, enabled: boolean) {
  const urls = useMemo(() => (document ? jobLinksIn(document) : []), [document]);
  const query = useQuery({
    queryKey: ["marketing-job-status", urls],
    queryFn: ({ signal }) => marketingAdminApi.jobStatus(urls, signal),
    enabled: enabled && urls.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return {
    closed: urls.length ? query.data : [],
    checking: query.isFetching,
    error: query.error ? "Couldn't check whether the jobs in the email are still open." : null,
  };
}

export interface EmailCheckState {
  issues: Issue[];
  counts: IssueCounts;
  /** The server part is running. */
  checking: boolean;
  /** Why the server part couldn't run, in words. */
  serverError: string | null;
}

export function useEmailCheck(input: {
  document: TEditorConfiguration;
  subject: string;
  preheader: string;
  /** The panel is open: run the server part. */
  open: boolean;
  /** Nothing to check yet (the template is loading). */
  disabled?: boolean;
}): EmailCheckState {
  const { open, disabled } = input;
  const live = useMemo(
    () => ({ document: input.document, subject: input.subject, preheader: input.preheader }),
    [input.document, input.subject, input.preheader]
  );
  const checked = useDebouncedValue(live, CHECK_DEBOUNCE_MS);
  const subject = checked.subject.trim();
  const preheader = checked.preheader.trim();

  const render = useQuery({
    queryKey: ["marketing-email-check-render", documentKey(checked.document), subject, preheader],
    queryFn: () => marketingAdminApi.render({ document: checked.document, subject, preheader }),
    enabled: open && !disabled,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: false,
  });
  const jobs = useClosedJobs(checked.document, open && !disabled);

  return useMemo(() => {
    const issues = checkEmail({
      document: checked.document,
      subject: checked.subject,
      preheader: checked.preheader,
      serverWarnings: render.data?.warnings,
      sizeBytes: render.data?.sizeBytes,
      closedJobUrls: jobs.closed,
    });
    const renderError = render.error
      ? `The server check couldn't run: ${describeMarketingError(marketingErrorOf(render.error))}`
      : null;
    return {
      issues,
      counts: issueCounts(issues),
      checking: open && (render.isFetching || jobs.checking),
      serverError: [renderError, jobs.error].filter(Boolean).join(" ") || null,
    };
  }, [checked, render.data, render.error, render.isFetching, jobs.closed, jobs.checking, jobs.error, open]);
}
