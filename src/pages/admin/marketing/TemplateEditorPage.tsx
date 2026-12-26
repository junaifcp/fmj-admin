// Email marketing (docs/email-marketing-ses 2.1, 2.6, 2.7): create or edit one template in
// the EmailBuilder.js editor. /admin/marketing/templates/new?starter=job_alert&theme=…&name=…,
// /admin/marketing/templates/new?from=<id>&name=… (a copy of a template's subject, preheader
// and design; nothing is saved until Create template) and /admin/marketing/templates/:id/edit.
// A new template waits for the brand kit, so its first draft already carries the brand
// (locked 48). The merge-tag menus list the custom variables used so far and make new ones;
// the Variables card shows the saved template's upload columns and its sample file (locked 47).
// Details holds the category and description, which only admins see.
// 2.9: unsaved work is kept in localStorage (useLocalDraft) and offered back on opening;
// an inbox line under Subject and Preheader; Preview as; and History (earlier saves).
// 2.10: Check runs the Email check (useEmailCheck); Show selects the block or the field.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, History, Loader2, Save, Send, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import EmailBuilderEditor, { type EmailBuilderEditorHandle } from "@/features/email-builder/EmailBuilderEditor";
import type { Issue } from "@/features/email-builder/emailCheck";
import type { DesignServices, SectionInput } from "@/features/email-builder/EditorServices";
import { starterContent, starterFor } from "@/features/email-builder/starters";
import { EmailCheckPanel } from "@/components/admin/marketing/EmailCheckPanel";
import { EmailPreviewDialog } from "@/components/admin/marketing/EmailPreviewDialog";
import { InboxPreview } from "@/components/admin/marketing/InboxPreview";
import { LeaveGuardDialog } from "@/components/admin/marketing/LeaveGuardDialog";
import { MergeTagField } from "@/components/admin/marketing/MergeTagField";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { SampleDownloadButtons, TemplateColumnChips } from "@/components/admin/marketing/TemplateColumnChips";
import { customVariablesIn, documentStrings } from "@/components/admin/marketing/mergeTags";
import {
  describeMarketingError,
  describeMarketingErrorWithDetails,
  fieldErrorsOf,
  stableStringify,
} from "@/components/admin/marketing/marketingText";
import { TestSendDialog } from "@/components/admin/marketing/TestSendDialog";
import { MARKETING_PATHS, templateEditPath } from "@/components/admin/marketing/paths";
import { useBrandKit } from "@/components/admin/marketing/useBrandKit";
import { useEmailCheck } from "@/components/admin/marketing/useEmailCheck";
import {
  localDraftKey,
  readLocalDraft,
  removeLocalDraft,
  useLocalDraft,
  type LocalDraft,
} from "@/components/admin/marketing/useLocalDraft";
import { VersionHistoryDrawer } from "@/components/admin/marketing/VersionHistoryDrawer";
import {
  MARKETING_TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  type EmailDocument,
  type MarketingApiError,
  type MarketingTemplate,
  type MarketingTemplateCategory,
  type MarketingTemplateInput,
  type RenderRequest,
  type TemplateVersion,
  type TestSendRequest,
} from "@/types/marketing";

const NAME_MAX = 120;
const SUBJECT_MAX = 200;
const PREHEADER_MAX = 200;
const DESCRIPTION_MAX = 500;
const NO_CATEGORY = "none";
/** Past this the subject's counter turns amber (2.9). */
const SUBJECT_PHONE = 60;

interface Draft {
  name: string;
  subject: string;
  preheader: string;
  document: EmailDocument;
  category: MarketingTemplateCategory | null;
  description: string;
}

const EMPTY_DRAFT: Draft = {
  name: "",
  subject: "",
  preheader: "",
  document: { root: { type: "EmailLayout", data: { childrenIds: [] } } },
  category: null,
  description: "",
};

const snapshotOf = (d: Draft) =>
  stableStringify({
    name: d.name.trim(),
    subject: d.subject.trim(),
    preheader: d.preheader.trim(),
    document: d.document,
    category: d.category,
    description: d.description.trim(),
  });

function draftOf(t: MarketingTemplate): Draft {
  return {
    name: t.name,
    subject: t.subject,
    preheader: t.preheader ?? "",
    document: t.document,
    category: t.category ?? null,
    description: t.description ?? "",
  };
}

/** A draft read back from localStorage, if it has the shape the editor needs. */
function storedDraftOf(value: unknown): Draft | null {
  const d = value as Partial<Draft> | null;
  const root = (d?.document as { root?: { type?: string } } | undefined)?.root;
  if (!d || typeof d.name !== "string" || typeof d.subject !== "string" || root?.type !== "EmailLayout") return null;
  return {
    name: d.name,
    subject: d.subject,
    preheader: typeof d.preheader === "string" ? d.preheader : "",
    document: d.document as EmailDocument,
    category: (d.category ?? null) as MarketingTemplateCategory | null,
    description: typeof d.description === "string" ? d.description : "",
  };
}

/** "14:32" today, else "25 Dec, 14:32". */
function draftTime(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`;
}

/** Category and description: only admins see them (the list filter and the grid's line). */
function DetailsPopover({
  category,
  description,
  onCategory,
  onDescription,
  disabled,
}: {
  category: MarketingTemplateCategory | null;
  description: string;
  onCategory: (c: MarketingTemplateCategory | null) => void;
  onDescription: (d: string) => void;
  disabled?: boolean;
}) {
  const length = description.trim().length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled} aria-label="Details" data-testid="details-button">
          <SlidersHorizontal className="h-4 w-4 sm:mr-1" />
          <span className="hidden sm:inline">{category ? TEMPLATE_CATEGORY_LABELS[category] : "Details"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3" data-testid="details-popover">
        <div className="space-y-1.5">
          <Label htmlFor="template-category">Category</Label>
          <Select
            value={category ?? NO_CATEGORY}
            onValueChange={(v) => onCategory(v === NO_CATEGORY ? null : (v as MarketingTemplateCategory))}
          >
            <SelectTrigger id="template-category" data-testid="category-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_CATEGORY}>No category</SelectItem>
              {MARKETING_TEMPLATE_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {TEMPLATE_CATEGORY_LABELS[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="template-description">Description</Label>
          <Textarea
            id="template-description"
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            rows={3}
            maxLength={DESCRIPTION_MAX + 50}
            placeholder="What this template is for"
          />
          <p className={length > DESCRIPTION_MAX ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            Only admins see this. {length}/{DESCRIPTION_MAX}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function TemplateEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAdminAuth();

  // A new template starts from ?from= (a copy of a template) or ?starter= (Blank when
  // missing), built once: the starter waits for the brand kit (the defaults if it fails).
  // The design tools (2.8) use the kit too, so it always loads; an edit doesn't wait for it.
  const fromId = id ? null : params.get("from");
  const { brand, isLoading: brandLoading } = useBrandKit();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshotOf(EMPTY_DRAFT));
  const [newReady, setNewReady] = useState(false);
  // The id whose saved copy is in `draft` (null: a new template).
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<Record<string, string>>({});

  const sourceQuery = useQuery({
    queryKey: ["marketing-template", fromId],
    queryFn: () => marketingAdminApi.getTemplate(fromId as string),
    enabled: !!fromId,
    refetchOnWindowFocus: false,
  });

  const startNew = useCallback((start: Draft) => {
    setDraft(start);
    setSavedSnapshot(snapshotOf(start));
    setNewReady(true);
  }, []);

  useEffect(() => {
    if (id || newReady) return;
    const name = (params.get("name") ?? "").slice(0, NAME_MAX);
    if (fromId) {
      const source = sourceQuery.data;
      if (!source || source._id !== fromId) return;
      startNew({
        name,
        subject: source.subject,
        preheader: source.preheader ?? "",
        document: source.document,
        category: source.category ?? null,
        description: "",
      });
      return;
    }
    if (brandLoading) return;
    const starter = starterFor(params.get("starter"));
    const content = starterContent(starter, brand, { theme: params.get("theme") });
    startNew({
      name,
      subject: content.subject,
      preheader: content.preheader,
      document: content.document as EmailDocument,
      category: starter.category,
      description: "",
    });
  }, [id, newReady, fromId, sourceQuery.data, brandLoading, brand, params, startNew]);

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

  const loading = id ? loadedId !== id : !newReady;
  const dirty = !loading && snapshotOf(draft) !== savedSnapshot;

  // Unsaved work kept in this browser (2.9). On opening, a kept draft that differs from the
  // saved copy is offered back; while the offer shows, nothing new is written over it.
  const draftKey = loading ? null : localDraftKey(id, params.get("starter"), fromId);
  const [offer, setOffer] = useState<(LocalDraft<Draft> & { key: string }) | null>(null);
  const checkedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!draftKey || checkedKey.current === draftKey) return;
    checkedKey.current = draftKey;
    const stored = readLocalDraft<unknown>(draftKey);
    const storedDraft = stored ? storedDraftOf(stored.draft) : null;
    if (stored && storedDraft && snapshotOf(storedDraft) !== savedSnapshot) {
      setOffer({ ...stored, draft: storedDraft, key: draftKey });
    } else {
      if (stored) removeLocalDraft(draftKey);
      setOffer(null);
    }
  }, [draftKey, savedSnapshot]);
  const baseVersion = id && template?._id === id ? template.version : null;
  const { clear: clearLocalDraft } = useLocalDraft({ key: draftKey, draft, baseVersion, active: dirty && !offer });
  // Back to the saved copy by hand: the kept draft is no longer news.
  const wasDirty = useRef(false);
  useEffect(() => {
    if (wasDirty.current && !dirty && !loading && !offer) clearLocalDraft();
    wasDirty.current = dirty;
  }, [dirty, loading, offer, clearLocalDraft]);

  const restoreOffer = () => {
    if (!offer) return;
    setDraft(offer.draft);
    setOffer(null);
  };
  const discardOffer = () => {
    if (!offer) return;
    removeLocalDraft(offer.key);
    setOffer(null);
  };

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
      // Saved: the kept draft (under the key this page had) is done with.
      clearLocalDraft();
      setOffer(null);
      queryClient.invalidateQueries({ queryKey: ["marketing-template-versions", saved._id] });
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
    if (draft.description.trim().length > DESCRIPTION_MAX) errors.description = `Description: at most ${DESCRIPTION_MAX} characters`;
    setLocalError(errors);
    if (Object.keys(errors).length) {
      toast.error(Object.values(errors)[0]);
      return;
    }
    save.mutate({
      name: draft.name.trim(),
      subject: draft.subject.trim(),
      preheader: draft.preheader.trim(),
      description: draft.description.trim(),
      // An update sends null to clear the category; a create leaves it out (1.7).
      ...(id ? { category: draft.category } : draft.category ? { category: draft.category } : {}),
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

  const uploadImage = useCallback(async (file: File, size?: { width?: number; height?: number }) => {
    try {
      return (await marketingAdminApi.uploadImage(file, size)).url;
    } catch (err) {
      const e = marketingErrorOf(err);
      throw new Error(
        e.code === "MARKETING_NOT_CONFIGURED"
          ? "Image upload isn't set up yet (the CDN address is missing on the server). Paste an https link instead."
          : describeMarketingError(e)
      );
    }
  }, []);

  // The design tools' services (2.8): each failure becomes an Error with words to show.
  const designServices = useMemo<DesignServices>(() => {
    const worded =
      <A extends unknown[], R>(call: (...args: A) => Promise<R>) =>
      async (...args: A): Promise<R> => {
        try {
          return await call(...args);
        } catch (err) {
          throw new Error(describeMarketingErrorWithDetails(marketingErrorOf(err)));
        }
      };
    return {
      brand,
      listSections: worded(() => marketingAdminApi.listSections()),
      saveSection: worded((input: SectionInput) => marketingAdminApi.createSection(input)),
      renameSection: worded((sectionId: string, name: string) => marketingAdminApi.updateSection(sectionId, { name })),
      deleteSection: worded((sectionId: string) => marketingAdminApi.deleteSection(sectionId)),
      searchJobs: worded((search: string, signal?: AbortSignal) => marketingAdminApi.searchJobs(search, { signal })),
      listImages: worded((p: { search?: string; page?: number }) => marketingAdminApi.listImages(p)),
      hideImage: worded((imageId: string) => marketingAdminApi.hideImage(imageId)),
    };
  }, [brand]);

  // Preview and test use what is on screen, saved or not.
  // The custom variables in what is on screen, for the merge-tag menus (2.6).
  const customVariables = useMemo(
    () => customVariablesIn(draft.subject, draft.preheader, ...documentStrings(draft.document)),
    [draft.subject, draft.preheader, draft.document]
  );
  // The sample comes from the saved template: the server derives its columns on save.
  const savedColumns = id && template?._id === id ? template.columns ?? [] : [];

  const adminEmail = user?.email ?? "";
  const previewAs = useMemo(() => ({ customVariables, adminEmail }), [customVariables, adminEmail]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const restoreVersion = (v: TemplateVersion) => {
    setDraft((d) => ({ ...d, name: v.name, subject: v.subject, preheader: v.preheader ?? "", document: v.document }));
    setHistoryOpen(false);
    toast.success(`Version ${v.version} loaded. Save to keep it.`);
  };

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<RenderRequest | null>(null);
  const openPreview = () => {
    setPreviewRequest({ document: draft.document, subject: draft.subject.trim(), preheader: draft.preheader.trim() });
    setPreviewOpen(true);
  };

  // The Email check (2.10): local rules as the draft changes, the server's part when opened.
  const editorRef = useRef<EmailBuilderEditorHandle>(null);
  const [checkOpen, setCheckOpen] = useState(false);
  const check = useEmailCheck({
    document: draft.document as any,
    subject: draft.subject,
    preheader: draft.preheader,
    open: checkOpen,
    disabled: loading,
  });
  const showIssue = (issue: Issue) => {
    if (issue.field) {
      document.getElementById(issue.field === "subject" ? "template-subject" : "template-preheader")?.focus();
    } else if (issue.blockId) {
      editorRef.current?.selectBlock(issue.blockId);
    }
  };

  const [testOpen, setTestOpen] = useState(false);
  const buildTestRequest = (to: string[]): TestSendRequest =>
    id && !dirty
      ? { templateId: id, to }
      : { document: draft.document, subject: draft.subject.trim(), preheader: draft.preheader.trim(), to };

  if (fromId && !newReady && sourceQuery.isError) {
    const e = marketingErrorOf(sourceQuery.error);
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(MARKETING_PATHS.templates)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Templates
        </Button>
        <MarketingErrorNotice
          error={e.status === 404 ? { ...e, message: "The template to start from doesn't exist." } : e}
        />
      </div>
    );
  }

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
          <DetailsPopover
            category={draft.category}
            description={draft.description}
            onCategory={(c) => set("category", c)}
            onDescription={(d) => set("description", d)}
            disabled={loading}
          />
          {template?.status === "archived" && <Badge variant="secondary">Archived</Badge>}
          {template && <Badge variant="outline">v{template.version}</Badge>}
          {!id && <Badge variant="outline">New</Badge>}
          {dirty && (
            <span className="text-xs text-amber-700" data-testid="dirty-marker">
              Unsaved changes
            </span>
          )}
          {id && template && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHistoryOpen(true)}
              disabled={loading}
              aria-label="History"
              data-testid="history-button"
            >
              <History className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">History</span>
            </Button>
          )}
          <EmailCheckPanel
            issues={check.issues}
            counts={check.counts}
            open={checkOpen}
            onOpenChange={setCheckOpen}
            checking={check.checking}
            serverError={check.serverError}
            onShow={showIssue}
            disabled={loading}
          />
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

      {offer && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:flex-row sm:items-center"
          data-testid="draft-banner"
        >
          <div className="min-w-0 flex-1">
            <p>Unsaved changes from {draftTime(offer.savedAt)}.</p>
            {offer.baseVersion !== null && template && template.version > offer.baseVersion && (
              <p className="text-xs" data-testid="draft-banner-newer">
                The template was saved after this (v{template.version}). Restoring puts these changes in the editor; nothing
                is saved until you press Save.
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" onClick={restoreOffer} data-testid="draft-restore">
              Restore
            </Button>
            <Button size="sm" variant="outline" onClick={discardOffer} data-testid="draft-discard">
              Discard
            </Button>
          </div>
        </div>
      )}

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
            softLimit={{ at: SUBJECT_PHONE, message: "Phones show about the first 40–60 characters" }}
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

      {!loading && (
        <InboxPreview
          subject={draft.subject}
          preheader={draft.preheader}
          adminEmail={adminEmail}
          customVariables={customVariables}
        />
      )}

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
          ref={editorRef}
          value={draft.document as any}
          onChange={onDocumentChange as any}
          onUploadImage={uploadImage}
          customVariables={customVariables}
          allowCustomVariables
          designServices={designServices}
          className="h-[calc(100vh-16rem)] min-h-[560px] rounded-md border"
        />
      )}

      <EmailPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} request={previewRequest} previewAs={previewAs} />
      {id && template && (
        <VersionHistoryDrawer
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          templateId={id}
          currentVersion={template.version}
          dirty={dirty}
          onRestore={restoreVersion}
        />
      )}
      <TestSendDialog
        open={testOpen}
        onOpenChange={setTestOpen}
        defaultTo={user?.email ? [user.email] : []}
        buildRequest={buildTestRequest}
        blockedReason={draft.subject.trim() ? null : "Add a subject first."}
      />
      <LeaveGuardDialog
        open={guard.blocked}
        onStay={guard.cancel}
        onLeave={() => {
          // Leaving on purpose drops the changes, so the kept copy goes too.
          clearLocalDraft();
          guard.proceed();
        }}
        what="the changes to this template"
      />
    </div>
  );
}
