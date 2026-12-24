// Email marketing (docs/email-marketing-ses 2.1, 2.6): create or edit one template in the
// EmailBuilder.js editor. /admin/marketing/templates/new?starter=job_alert&name=…
// and /admin/marketing/templates/:id/edit. The merge-tag menus list the custom variables
// used so far and make new ones; the Variables card shows the saved template's upload
// columns and its sample file (locked 47).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import EmailBuilderEditor from "@/features/email-builder/EmailBuilderEditor";
import { starterFor } from "@/features/email-builder/starters";
import { EmailPreviewDialog } from "@/components/admin/marketing/EmailPreviewDialog";
import { LeaveGuardDialog } from "@/components/admin/marketing/LeaveGuardDialog";
import { MergeTagField } from "@/components/admin/marketing/MergeTagField";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { SampleDownloadButtons, TemplateColumnChips } from "@/components/admin/marketing/TemplateColumnChips";
import { customVariablesIn, documentStrings } from "@/components/admin/marketing/mergeTags";
import { describeMarketingError, fieldErrorsOf, stableStringify } from "@/components/admin/marketing/marketingText";
import { TestSendDialog } from "@/components/admin/marketing/TestSendDialog";
import { MARKETING_PATHS, templateEditPath } from "@/components/admin/marketing/paths";
import type {
  EmailDocument,
  MarketingApiError,
  MarketingTemplate,
  MarketingTemplateInput,
  RenderRequest,
  TestSendRequest,
} from "@/types/marketing";

const NAME_MAX = 120;
const SUBJECT_MAX = 200;
const PREHEADER_MAX = 200;

interface Draft {
  name: string;
  subject: string;
  preheader: string;
  document: EmailDocument;
}

const snapshotOf = (d: Draft) =>
  stableStringify({ name: d.name.trim(), subject: d.subject.trim(), preheader: d.preheader.trim(), document: d.document });

function draftOf(t: MarketingTemplate): Draft {
  return { name: t.name, subject: t.subject, preheader: t.preheader ?? "", document: t.document };
}

export default function TemplateEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAdminAuth();

  // A new template starts from the starter in ?starter= (Blank when missing).
  const [initial] = useState<Draft>(() => {
    const starter = starterFor(params.get("starter"));
    return {
      name: (params.get("name") ?? "").slice(0, NAME_MAX),
      subject: starter.subject,
      preheader: starter.preheader,
      document: starter.document() as EmailDocument,
    };
  });
  const [draft, setDraft] = useState<Draft>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshotOf(initial));
  // The id whose saved copy is in `draft` (null: a new template).
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<Record<string, string>>({});

  const templateQuery = useQuery({
    queryKey: ["marketing-template", id],
    queryFn: () => marketingAdminApi.getTemplate(id as string),
    enabled: !!id,
    // The app's default staleTime is 5 minutes: read again on every opening anyway.
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const template = templateQuery.data;
  const fresh = templateQuery.isFetchedAfterMount;

  // Load the saved template once per id, from a fresh read (the list may have cached an
  // older copy). A later refetch never overwrites the admin's edits.
  useEffect(() => {
    if (!template || !fresh || template._id !== id || loadedId === id) return;
    const loaded = draftOf(template);
    setDraft(loaded);
    setSavedSnapshot(snapshotOf(loaded));
    setLoadedId(template._id);
  }, [template, fresh, id, loadedId]);

  const loading = !!id && loadedId !== id;
  const dirty = !loading && snapshotOf(draft) !== savedSnapshot;

  const save = useMutation({
    mutationFn: (input: MarketingTemplateInput) =>
      id ? marketingAdminApi.updateTemplate(id, input) : marketingAdminApi.createTemplate(input),
    onSuccess: (saved, input) => {
      const created = !id;
      setLoadedId(saved._id);
      queryClient.setQueryData(["marketing-template", saved._id], saved);
      queryClient.invalidateQueries({ queryKey: ["marketing-templates"] });
      const server = draftOf(saved);
      // Keep the editor's own document unless the server changed it (it can normalise).
      setDraft((current) => {
        const sentDoc = stableStringify(input.document);
        const changedSince = stableStringify(current.document) !== sentDoc;
        if (changedSince) return current;
        return stableStringify(server.document) === sentDoc ? { ...server, document: current.document } : server;
      });
      setSavedSnapshot(snapshotOf(server));
      toast.success(created ? "Template created" : `Template saved (version ${saved.version})`);
      if (created) {
        guard.bypass(() => navigate(templateEditPath(saved._id), { replace: true }));
      }
    },
    onError: (err) => toast.error(describeMarketingError(marketingErrorOf(err))),
  });
  const saveError = save.isError ? marketingErrorOf(save.error) : null;
  const fieldErrors = { ...fieldErrorsOf(saveError), ...localError };

  const guard = useUnsavedChangesGuard(dirty && !save.isPending);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (localError[key as string]) setLocalError((e) => ({ ...e, [key as string]: "" }));
  };
  const onDocumentChange = useCallback((document: EmailDocument) => {
    setDraft((d) => (d.document === document ? d : { ...d, document }));
  }, []);

  const doSave = () => {
    const errors: Record<string, string> = {};
    if (!draft.name.trim()) errors.name = "Add a name";
    if (draft.name.trim().length > NAME_MAX) errors.name = `At most ${NAME_MAX} characters`;
    if (!draft.subject.trim()) errors.subject = "Add a subject";
    if (draft.subject.trim().length > SUBJECT_MAX) errors.subject = `At most ${SUBJECT_MAX} characters`;
    if (draft.preheader.trim().length > PREHEADER_MAX) errors.preheader = `At most ${PREHEADER_MAX} characters`;
    setLocalError(errors);
    if (Object.keys(errors).length) {
      toast.error(Object.values(errors)[0]);
      return;
    }
    save.mutate({
      name: draft.name.trim(),
      subject: draft.subject.trim(),
      preheader: draft.preheader.trim(),
      document: draft.document,
    });
  };
  const saveRef = useRef(doSave);
  saveRef.current = doSave;

  // Ctrl/Cmd+S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const uploadImage = useCallback(async (file: File) => {
    try {
      return (await marketingAdminApi.uploadImage(file)).url;
    } catch (err) {
      const e = marketingErrorOf(err);
      throw new Error(
        e.code === "MARKETING_NOT_CONFIGURED"
          ? "Image upload isn't set up yet (the CDN address is missing on the server). Paste an https link instead."
          : describeMarketingError(e)
      );
    }
  }, []);

  // Preview and test use what is on screen, saved or not.
  // The custom variables in what is on screen, for the merge-tag menus (2.6).
  const customVariables = useMemo(
    () => customVariablesIn(draft.subject, draft.preheader, ...documentStrings(draft.document)),
    [draft.subject, draft.preheader, draft.document]
  );
  // The sample comes from the saved template: the server derives its columns on save.
  const savedColumns = id && template?._id === id ? template.columns ?? [] : [];

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<RenderRequest | null>(null);
  const openPreview = () => {
    setPreviewRequest({ document: draft.document, subject: draft.subject.trim(), preheader: draft.preheader.trim() });
    setPreviewOpen(true);
  };

  const [testOpen, setTestOpen] = useState(false);
  const buildTestRequest = (to: string[]): TestSendRequest =>
    id && !dirty
      ? { templateId: id, to }
      : { document: draft.document, subject: draft.subject.trim(), preheader: draft.preheader.trim(), to };

  if (id && loading && templateQuery.isError) {
    const e = marketingErrorOf(templateQuery.error);
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(MARKETING_PATHS.templates)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Templates
        </Button>
        <MarketingErrorNotice error={e.status === 404 ? { ...e, message: "This template doesn't exist." } : e} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="px-2"
          onClick={() => navigate(MARKETING_PATHS.templates)}
          aria-label="Back to templates"
        >
          <ArrowLeft className="h-4 w-4 sm:mr-1" />
          <span className="hidden sm:inline">Templates</span>
        </Button>
        <div className="min-w-[12rem] flex-1">
          {loading ? (
            <Skeleton className="h-9 w-64" />
          ) : (
            <Input
              aria-label="Template name"
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Template name"
              maxLength={NAME_MAX + 20}
              aria-invalid={!!fieldErrors.name || undefined}
              className="h-9 border-transparent px-2 text-lg font-semibold shadow-none hover:border-input focus-visible:border-input"
            />
          )}
          {fieldErrors.name && <p className="px-2 text-xs text-destructive">{fieldErrors.name}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {template?.status === "archived" && <Badge variant="secondary">Archived</Badge>}
          {template && <Badge variant="outline">v{template.version}</Badge>}
          {!id && <Badge variant="outline">New</Badge>}
          {dirty && (
            <span className="text-xs text-amber-700" data-testid="dirty-marker">
              Unsaved changes
            </span>
          )}
          <Button variant="outline" size="sm" onClick={openPreview} disabled={loading} aria-label="Preview">
            <Eye className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">Preview</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTestOpen(true)} disabled={loading} aria-label="Send test">
            <Send className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">Send test</span>
          </Button>
          <Button size="sm" onClick={doSave} disabled={loading || save.isPending || (!!id && !dirty)}>
            {save.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
            {id ? "Save" : "Create template"}
          </Button>
        </div>
      </div>

      {template?.status === "archived" && (
        <p className="text-sm text-muted-foreground">
          This template is archived. You can still edit it, but new campaigns can't use it until it's restored.
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <MergeTagField
            id="template-subject"
            label="Subject"
            required
            value={draft.subject}
            onChange={(v) => set("subject", v)}
            maxLength={SUBJECT_MAX}
            placeholder="New jobs for you, {{firstName|there}}"
            disabled={loading}
            customVariables={customVariables}
            allowCustom
          />
          {fieldErrors.subject && <p className="text-xs text-destructive">{fieldErrors.subject}</p>}
        </div>
        <div>
          <MergeTagField
            id="template-preheader"
            label="Preheader"
            value={draft.preheader}
            onChange={(v) => set("preheader", v)}
            maxLength={PREHEADER_MAX}
            placeholder="The grey line after the subject in the inbox"
            hint="Optional. Shown after the subject in most inboxes."
            disabled={loading}
            customVariables={customVariables}
            allowCustom
          />
          {fieldErrors.preheader && <p className="text-xs text-destructive">{fieldErrors.preheader}</p>}
        </div>
      </div>

      {saveError && saveError.code !== "VALIDATION_ERROR" && (
        <MarketingErrorNotice error={saveError} />
      )}

      {!loading && (
        <section
          aria-label="Variables"
          data-testid="variables-card"
          className="flex flex-col gap-2 rounded-md border bg-muted/30 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center"
        >
          <p className="shrink-0 text-sm font-medium">Variables</p>
          {savedColumns.length > 0 ? (
            <TemplateColumnChips columns={savedColumns} className="min-w-0 flex-1" />
          ) : (
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              {id ? "Save the template to get the columns of its upload file." : "Create the template to get the columns of its upload file."}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {dirty && savedColumns.length > 0 && (
              <span className="text-xs text-amber-700" data-testid="sample-needs-save">
                Save to update the sample
              </span>
            )}
            <SampleDownloadButtons
              template={savedColumns.length && template ? { name: template.name, columns: savedColumns } : null}
              disabled={dirty}
            />
          </div>
        </section>
      )}

      {loading ? (
        <Skeleton className="h-[calc(100vh-16rem)] min-h-[520px] w-full" />
      ) : (
        <EmailBuilderEditor
          value={draft.document as any}
          onChange={onDocumentChange as any}
          onUploadImage={uploadImage}
          customVariables={customVariables}
          allowCustomVariables
          className="h-[calc(100vh-16rem)] min-h-[560px] rounded-md border"
        />
      )}

      <EmailPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} request={previewRequest} />
      <TestSendDialog
        open={testOpen}
        onOpenChange={setTestOpen}
        defaultTo={user?.email ? [user.email] : []}
        buildRequest={buildTestRequest}
        blockedReason={draft.subject.trim() ? null : "Add a subject first."}
      />
      <LeaveGuardDialog open={guard.blocked} onStay={guard.cancel} onLeave={guard.proceed} what="the changes to this template" />
    </div>
  );
}
