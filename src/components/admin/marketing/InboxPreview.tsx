// Email marketing (docs/email-marketing-ses 2.9): how the email sits in a phone's inbox.
// The sender, the subject in bold and the preheader in grey, each cut where a phone cuts
// it (about 40 characters), with the merge tags filled for the "Preview as" person.
import React from "react";
import { cn } from "@/lib/utils";
import { fillMergeTags, type CustomVariable } from "./mergeTags";
import { previewVarsOf, usePreviewAs } from "./previewAs";

/** About what one line of a phone's inbox shows. */
const INBOX_LINE_CHARS = 40;
const SENDER = "FitMyJob";

const cut = (text: string, max = INBOX_LINE_CHARS) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
};

export function InboxPreview({
  subject,
  preheader,
  adminEmail,
  customVariables,
  className,
}: {
  subject: string;
  preheader: string;
  adminEmail: string;
  customVariables: CustomVariable[];
  className?: string;
}) {
  const [values] = usePreviewAs();
  const vars = previewVarsOf(values, adminEmail, customVariables);
  const shownSubject = cut(fillMergeTags(subject, vars));
  const shownPreheader = cut(fillMergeTags(preheader, vars));

  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs text-muted-foreground">In a phone's inbox</p>
      <div
        className="flex max-w-sm items-start gap-3 rounded-lg border bg-background px-3 py-2 shadow-sm"
        data-testid="inbox-preview"
        aria-label="How the email shows in a phone's inbox"
      >
        <div
          aria-hidden
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          F
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold">{SENDER}</span>
            <span className="shrink-0 text-xs text-muted-foreground">now</span>
          </div>
          <p className="truncate text-sm font-semibold" data-testid="inbox-subject" title={shownSubject}>
            {shownSubject || <span className="font-normal italic text-muted-foreground">No subject</span>}
          </p>
          <p className="truncate text-sm text-muted-foreground" data-testid="inbox-preheader">
            {shownPreheader || <span className="italic">No preheader: the inbox shows the email's first words</span>}
          </p>
        </div>
      </div>
    </div>
  );
}
