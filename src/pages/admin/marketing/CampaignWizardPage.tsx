// Email marketing (docs/email-marketing-ses 2.3, 2.6): make or edit a campaign in four
// steps, Details → Audience → Review → Send. /admin/marketing/campaigns/new (the nav's
// "Send email") and /admin/marketing/campaigns/:id/edit (draft or scheduled).
//
// The audience is FitMyJob users picked with filters, a saved contact list, or a file
// uploaded here for the template (2.6, locked 47): the file is saved as a contact list,
// and Review steps through its first people with their own values. Columns the template
// uses but the list lacks, or custom variables FitMyJob users have no values for, are
// warned about; nothing is blocked (owner).
//
// The draft is saved on each Next (create, then update). The furthest step reached, the
// two review ticks and a location filter's place name are kept in this browser per
// campaign, so coming back opens where the admin left off. A scheduled campaign keeps its
// template and audience (the API answers 409 NOT_EDITABLE): those steps are locked, with
// Unschedule. Times are typed and shown in IST; the API gets UTC ISO strings.
// Review shows the Email check (2.10) for the template with this subject and preheader.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Lock,
  Search,
  Send,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { formatIst, formatRelativeIst, istInputToUtcIso, utcToIstInput } from "@/utils/ist";
import type {
  AudienceSpec,
  FooterKind,
  MarketingApiError,
  MarketingCampaign,
  MarketingContactList,
  MarketingTemplateSummary,
  PreviewVars,
  TemplateColumn,
} from "@/types/marketing";
import { AudienceFilters } from "@/components/admin/marketing/AudienceFilters";
import { AudienceCountCard } from "@/components/admin/marketing/AudienceCountCard";
import { CampaignStatusBadge } from "@/components/admin/marketing/CampaignStatusBadge";
import { ContactListPicker } from "@/components/admin/marketing/ContactListPicker";
import { EmailCheckSummary } from "@/components/admin/marketing/EmailCheckPanel";
import { EmailPreviewPanel } from "@/components/admin/marketing/EmailPreviewPanel";
import { LeaveGuardDialog } from "@/components/admin/marketing/LeaveGuardDialog";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { MergeTagField } from "@/components/admin/marketing/MergeTagField";
import { TemplatePreview } from "@/components/admin/marketing/TemplatePreview";
import { TestSendDialog } from "@/components/admin/marketing/TestSendDialog";
import { UploadRecipientsPanel, type SavedUpload } from "@/components/admin/marketing/UploadRecipientsPanel";
import {
  AUDIENCE_CHOICES,
  CONFIRM_NAME_ABOVE,
  audienceChoiceOf,
  audienceIncomplete,
  audienceKindLabel,
  cleanFilters,
  describeFilters,
  formatCount,
  slugPreview,
  type AudienceChoice,
} from "@/components/admin/marketing/audience";
import {
  CAMPAIGN_NAME_MAX,
  CAMPAIGN_PREHEADER_MAX,
  CAMPAIGN_SUBJECT_MAX,
  EMPTY_DRAFT,
  WIZARD_STEPS,
  campaignPatch,
  clampStep,
  contactPreviewVars,
  draftAudience,
  draftOfCampaign,
  draftSnapshot,
  estimateSend,
  forgetWizardMemory,
  missingListColumns,
  readWizardMemory,
  restoreListChoice,
  reviewFingerprint,
  writeWizardMemory,
  type CampaignDraft,
  type WizardStep,
} from "@/components/admin/marketing/campaignWizard";
import { emptyCellText } from "@/components/admin/marketing/sampleFile";
import { describeMarketingError, fieldErrorsOf, stableStringify, type PreviewDevice } from "@/components/admin/marketing/marketingText";
import { MARKETING_PATHS, campaignEditPath, campaignReportPath, templateEditPath } from "@/components/admin/marketing/paths";
import { useClosedJobs } from "@/components/admin/marketing/useEmailCheck";
import { checkEmail } from "@/features/email-builder/emailCheck";
import type { TEditorConfiguration } from "@/features/email-builder/documents/editor/core";

const NEW = "new";
const EDITABLE = ["draft", "scheduled"];
const MIN_LEAD_MS = 5 * 60_000;
const MAX_AHEAD_MS = 90 * 24 * 3600_000;
type Ticks = { subject: boolean; test: boolean; for: string };
const NO_TICKS: Ticks = { subject: false, test: false, for: "" };
/** Review steps through this many of a list's people (2.6). */
const REVIEW_RECIPIENTS = 5;
const NAME_COLUMNS = new Set(["email", "firstName", "lastName"]);

/** What the column warning says (2.6): which columns get no values, and what they show. */
interface ColumnWarningInfo {
  title: string;
  columns: TemplateColumn[];
  hint: string;
}

function ColumnWarning({ warning }: { warning: ColumnWarningInfo | null }) {
  if (!warning) return null;
  return (
    <Alert className="border-amber-300 bg-amber-50 text-amber-950" data-testid="column-warning">
      <AlertTriangle className="h-4 w-4 !text-amber-700" />
      <AlertTitle className="leading-snug">{warning.title}</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-0.5 text-sm">
          {warning.columns.map((c) => (
            <li key={c.name}>
              <code className="font-mono">{c.name}</code> → {emptyCellText(c)}
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-amber-900">{warning.hint}</p>
      </AlertDescription>
    </Alert>
  );
}

/** Tomorrow at `hour`:00 IST, as a datetime-local value. */
function tomorrowAtIst(hour: number): string {
  const today = utcToIstInput(Date.now()).slice(0, 10);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:00`;
}

/** True once the element has been near the screen (thumbnails render lazily). */
function useSeen<T extends Element>(): [React.RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    }, { rootMargin: "200px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

function Stepper({
  step,
  reached,
  onGo,
  disabled,
}: {
  step: WizardStep;
  reached: WizardStep;
  onGo: (s: WizardStep) => void;
  disabled?: boolean;
}) {
  return (
    <nav aria-label="Campaign steps">
      <ol className="flex items-center gap-1 sm:gap-2">
        {WIZARD_STEPS.map((label, i) => {
          const current = i === step;
          const done = i < step || (i <= reached && !current);
          return (
            <li key={label} className={cn("flex items-center gap-1 sm:gap-2", i < WIZARD_STEPS.length - 1 && "flex-1")}>
              <button
                type="button"
                onClick={() => onGo(clampStep(i))}
                disabled={disabled || i > reached || current}
                aria-current={current ? "step" : undefined}
                aria-label={`Step ${i + 1}: ${label}`}
                className="flex items-center gap-2 rounded-md p-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    current && "border-primary bg-primary text-primary-foreground",
                    !current && done && "border-primary text-primary",
                    !current && !done && "text-muted-foreground"
                  )}
                >
                  {done && i < step ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={cn("hidden sm:inline", current ? "font-semibold" : "text-muted-foreground")}>{label}</span>
              </button>
              {i < WIZARD_STEPS.length - 1 && <span className="h-px flex-1 bg-border" aria-hidden />}
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-sm font-medium sm:hidden" data-testid="step-label">
        Step {step + 1} of {WIZARD_STEPS.length} · {WIZARD_STEPS[step]}
      </p>
    </nav>
  );
}

function TemplateOption({
  template,
  selected,
  disabled,
  onPick,
}: {
  template: MarketingTemplateSummary;
  selected: boolean;
  disabled?: boolean;
  onPick: () => void;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div
      ref={ref}
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled || undefined}
      aria-label={template.name}
      tabIndex={disabled ? -1 : 0}
      data-testid="template-option"
      onClick={() => !disabled && onPick()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onPick();
        }
      }}
      className={cn(
        "flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <div className="pointer-events-none h-40 overflow-hidden border-b bg-slate-100 p-2" aria-hidden>
        {seen && (
          <TemplatePreview
            templateId={template._id}
            showInboxLine={false}
            maxHeight={150}
            frameClassName="border-0 bg-transparent p-0"
          />
        )}
      </div>
      <div className="space-y-0.5 p-3">
        <p className="flex items-center justify-between gap-2 text-sm font-medium">
          <span className="truncate">{template.name}</span>
          {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
        </p>
        <p className="truncate text-xs text-muted-foreground">{template.subject || "(no subject)"}</p>
        <p className="text-xs text-muted-foreground">
          v{template.version} · updated {formatRelativeIst(template.updatedAt)}
        </p>
        {selected && !!template.variables?.length && (
          <ul className="flex flex-wrap gap-1 pt-1.5" aria-label="Its variables" data-testid="template-variables">
            {template.variables.map((v) => (
              <li
                key={v}
                className="max-w-full truncate rounded-full border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px]"
                title="A custom variable: a column of the upload file"
              >
                {v}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function ChoiceCard({
  selected,
  onSelect,
  icon,
  title,
  body,
  disabled,
  testId,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      data-testid={testId}
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
      )}
    >
      <span className={cn("mt-0.5", selected ? "text-primary" : "text-muted-foreground")}>{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{body}</span>
      </span>
    </button>
  );
}

export default function CampaignWizardPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAdminAuth();

  const campaignQuery = useQuery({
    queryKey: ["marketing-campaign", id],
    queryFn: () => marketingAdminApi.getCampaign(id as string),
    enabled: !!id,
    // The app's default staleTime is 5 minutes: read the campaign again on every opening.
    refetchOnMount: "always",
    retry: false,
  });
  const campaign = id ? campaignQuery.data : undefined;

  const [draft, setDraft] = useState<CampaignDraft>(EMPTY_DRAFT);
  const [loadedId, setLoadedId] = useState<string | null>(id ? null : NEW);
  const [step, setStep] = useState<WizardStep>(0);
  const [reached, setReached] = useState<WizardStep>(0);
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const [ticks, setTicks] = useState<Ticks>(NO_TICKS);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepError, setStepError] = useState<MarketingApiError | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [templateSearch, setTemplateSearch] = useState("");
  /** The subject and preheader of the template picked last, when they weren't copied in. */
  const [templateText, setTemplateText] = useState<{ subject: string; preheader: string } | null>(null);
  const prefillRef = useRef<{ subject: string; preheader: string } | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const justCreatedRef = useRef(false);
  /** The list saved from an uploaded file (2.6), kept in this browser with the file's name. */
  const [uploaded, setUploaded] = useState<SavedUpload | null>(null);
  /** The list last picked under "Saved contact list", restored when that card is picked again. */
  const savedPickRef = useRef<string | null>(null);
  const [recipientIndex, setRecipientIndex] = useState(0);

  // Send step
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [when, setWhen] = useState(() => tomorrowAtIst(10));
  const [confirmText, setConfirmText] = useState("");
  const [serverWantsConfirm, setServerWantsConfirm] = useState(false);
  const [sendError, setSendError] = useState<MarketingApiError | null>(null);

  const loading = !!id && loadedId !== id;

  // A saved campaign: fill the page once per id, from a fresh read.
  useEffect(() => {
    if (!id) {
      if (loadedId !== NEW && !justCreatedRef.current) {
        setDraft(EMPTY_DRAFT);
        setStep(0);
        setReached(0);
        setTicks(NO_TICKS);
        setPlaceLabel(null);
        setUploaded(null);
        savedPickRef.current = null;
        setLoadedId(NEW);
      }
      return;
    }
    justCreatedRef.current = false;
    if (loadedId === id || !campaignQuery.isFetchedAfterMount || !campaignQuery.data) return;
    const c = campaignQuery.data;
    const memory = readWizardMemory(id);
    // "Upload a file" stays picked after a reload (2.6). Only a draft's audience can change.
    const fromServer = draftOfCampaign(c);
    const restored = restoreListChoice(fromServer, memory);
    const loaded =
      c.status === "draft" || (restored.kind === fromServer.kind && restored.contactListId === fromServer.contactListId)
        ? restored
        : fromServer;
    setDraft(loaded);
    setUploaded(memory?.upload ?? null);
    savedPickRef.current = loaded.kind === "contact_list" && loaded.listSource === "saved" ? loaded.contactListId : null;
    let start = memory?.reached ?? (c.status === "scheduled" ? 3 : 0);
    // An audience still waiting for its file opens on Audience.
    if (start > 1 && audienceIncomplete(draftAudience(loaded))) start = 1;
    setReached(start);
    setStep(start);
    setTicks(memory?.ticks ?? NO_TICKS);
    setPlaceLabel(memory?.placeLabel ?? null);
    if (c.status === "scheduled" && c.scheduledAt) {
      setMode("schedule");
      setWhen(utcToIstInput(c.scheduledAt));
    }
    prefillRef.current = null;
    setTemplateText(null);
    setLoadedId(id);
  }, [id, loadedId, campaignQuery.isFetchedAfterMount, campaignQuery.data]);

  const locked = campaign?.status === "scheduled";
  const notEditable = !!campaign && !EDITABLE.includes(campaign.status);

  // ---------- unsaved changes ----------

  const savedSnapshot = useMemo(
    () => draftSnapshot(campaign ? draftOfCampaign(campaign) : EMPTY_DRAFT),
    [campaign]
  );
  const dirty = !loading && !notEditable && draftSnapshot(draft) !== savedSnapshot;

  // ---------- data for the steps ----------

  const templates = useQuery({
    queryKey: ["marketing-templates", "campaign-picker"],
    queryFn: () => marketingAdminApi.listTemplates({ status: "active", limit: 100 }),
    enabled: !loading && !notEditable,
    staleTime: 60_000,
  });
  const activeTemplates = useMemo(() => templates.data?.items ?? [], [templates.data]);
  const pickedTemplateArchived =
    !!draft.templateId && templates.isSuccess && !activeTemplates.some((t) => t._id === draft.templateId);
  const shownTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return q ? activeTemplates.filter((t) => t.name.toLowerCase().includes(q)) : activeTemplates;
  }, [activeTemplates, templateSearch]);

  const spec = draftAudience(draft);
  const specKey = stableStringify(spec);
  const debouncedKey = useDebouncedValue(specKey, 500);
  const debouncedSpec = useMemo(() => JSON.parse(debouncedKey) as AudienceSpec, [debouncedKey]);
  const countQuery = useQuery({
    queryKey: ["marketing-audience-count", debouncedKey],
    queryFn: ({ signal }) => marketingAdminApi.countAudience(debouncedSpec, signal),
    enabled: !loading && !notEditable && step >= 1 && !audienceIncomplete(debouncedSpec),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const countCurrent = debouncedKey === specKey && !countQuery.isPlaceholderData && !!countQuery.data;
  const eligible = countCurrent ? countQuery.data!.eligible : undefined;
  /** Send waits for the count (it decides the name check); if counting fails, the server still checks. */
  const counting = eligible === undefined && !(countQuery.isError && debouncedKey === specKey);

  const contactLists = useQuery({
    queryKey: ["marketing-contact-lists", "active"],
    queryFn: () => marketingAdminApi.listContactLists({ status: "active", limit: 100 }),
    enabled: draft.kind === "contact_list" && step >= 1,
    staleTime: 60_000,
  });
  // The audience's list with its columns, for the warnings and the upload summary (2.6).
  const listAudience = draft.kind === "contact_list" && !!draft.contactListId;
  const audienceListQuery = useQuery({
    queryKey: ["marketing-contact-list", draft.contactListId],
    queryFn: () => marketingAdminApi.getContactList(draft.contactListId as string),
    enabled: listAudience && step >= 1 && !loading && !notEditable,
    staleTime: 60_000,
  });
  const audienceList = listAudience && audienceListQuery.data?._id === draft.contactListId ? audienceListQuery.data : undefined;
  const pickedList =
    audienceList ??
    contactLists.data?.items.find((l) => l._id === draft.contactListId) ??
    (campaign?.contactList && String(campaign.audience?.contactListId) === draft.contactListId
      ? { name: campaign.contactList.name, source: campaign.contactList.source }
      : null);
  const uploadSaved = draft.kind === "contact_list" && draft.listSource === "upload" && !!uploaded && uploaded.listId === draft.contactListId;

  const overview = useQuery({
    queryKey: ["marketing-overview"],
    queryFn: () => marketingAdminApi.getOverview(),
    enabled: !loading && step >= 2,
    staleTime: 60_000,
  });

  // The full template (its columns and variables) on every step since 2.6: Details lists
  // its variables, Audience builds the sample and the warnings, Review renders it.
  const templateQuery = useQuery({
    queryKey: ["marketing-template", draft.templateId],
    queryFn: () => marketingAdminApi.getTemplate(draft.templateId as string),
    enabled: !!draft.templateId && !loading && !notEditable,
    staleTime: 60_000,
  });
  const fullTemplate = templateQuery.data?._id === draft.templateId ? templateQuery.data : undefined;
  /** The template's custom variables, for the subject and preheader menus. */
  const templateVariables = useMemo(
    () => (fullTemplate?.columns ?? []).filter((c) => !NAME_COLUMNS.has(c.name)).map((c) => ({ name: c.name, fallback: c.fallback })),
    [fullTemplate]
  );

  // Review with a list audience: its first people, each rendered with their own values.
  const reviewContacts = useQuery({
    queryKey: ["marketing-review-contacts", draft.contactListId],
    queryFn: () => marketingAdminApi.listContacts(draft.contactListId as string, { limit: REVIEW_RECIPIENTS }),
    enabled: step === 2 && listAudience,
    staleTime: 60_000,
    retry: false,
  });
  useEffect(() => setRecipientIndex(0), [draft.contactListId]);
  const reviewRecipients = listAudience ? reviewContacts.data?.items ?? [] : [];
  const recipientAt = reviewRecipients.length ? Math.min(recipientIndex, reviewRecipients.length - 1) : 0;
  const recipient = reviewRecipients[recipientAt];
  const recipientVars: PreviewVars | undefined = useMemo(() => (recipient ? contactPreviewVars(recipient) : undefined), [recipient]);
  const recipientsSettled = !listAudience || reviewContacts.isFetched;

  const footerKind: FooterKind = draft.kind === "contact_list" ? "contact" : "user";
  const renderQuery = useQuery({
    queryKey: [
      "marketing-campaign-render",
      draft.templateId,
      fullTemplate?.version,
      fullTemplate?.updatedAt,
      draft.subject,
      draft.preheader,
      footerKind,
      recipientVars ? stableStringify(recipientVars) : null,
    ],
    queryFn: () =>
      marketingAdminApi.render({
        document: fullTemplate!.document,
        subject: draft.subject,
        preheader: draft.preheader,
        footerKind,
        ...(recipientVars ? { vars: recipientVars } : {}),
      }),
    enabled: step === 2 && !!fullTemplate && recipientsSettled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

  // The Email check (2.10): the template with this campaign's subject and preheader, the
  // render's warnings and size, and the jobs that closed. Read only; nothing is blocked.
  const checkDocument = step === 2 ? (fullTemplate?.document as TEditorConfiguration | undefined) : undefined;
  const closedJobs = useClosedJobs(checkDocument, step === 2);
  const checkIssues = useMemo(
    () =>
      checkDocument
        ? checkEmail({
            document: checkDocument,
            subject: draft.subject,
            preheader: draft.preheader,
            serverWarnings: renderQuery.data?.warnings,
            sizeBytes: renderQuery.data?.sizeBytes,
            closedJobUrls: closedJobs.closed,
          })
        : null,
    [checkDocument, draft.subject, draft.preheader, renderQuery.data, closedJobs.closed]
  );

  // Columns that get no values (2.6): the list's missing ones, or every custom variable
  // for FitMyJob users. Shown on Audience and again on Review; nothing is blocked.
  const columnWarning = useMemo((): ColumnWarningInfo | null => {
    const columns = fullTemplate?.columns ?? [];
    if (!columns.length) return null;
    if (draft.kind === "contact_list") {
      if (!audienceList) return null;
      const missing = missingListColumns(columns, audienceList.columns ?? []);
      if (!missing.length) return null;
      return {
        title: `The list has no ${missing.length === 1 ? "column" : "columns"} for ${missing.map((c) => c.name).join(", ")}. Every email uses the fallback text there, or blank.`,
        columns: missing,
        hint:
          draft.listSource === "upload"
            ? "Add the columns to the file and use Replace file, or go on as it is."
            : "Pick or upload a list with these columns, or go on as it is.",
      };
    }
    const custom = columns.filter((c) => !NAME_COLUMNS.has(c.name));
    if (!custom.length) return null;
    return {
      title: `FitMyJob users have no values for ${custom.map((c) => c.name).join(", ")}. They get the fallback text, or blank.`,
      columns: custom,
      hint: "To give each person their own values, upload a file instead.",
    };
  }, [fullTemplate, draft.kind, draft.listSource, audienceList]);

  // ---------- saving ----------

  /** Keep the full answer (template, list, names) and lay the saved fields over it. */
  const onSaved = (saved: MarketingCampaign) => {
    queryClient.setQueryData<MarketingCampaign>(["marketing-campaign", saved._id], (old) => ({
      ...(old ?? ({} as MarketingCampaign)),
      ...saved,
      template: old?.template ?? null,
      contactList: old?.contactList ?? null,
    }));
    queryClient.invalidateQueries({ queryKey: ["marketing-campaign", saved._id] });
    queryClient.invalidateQueries({ queryKey: ["marketing-campaigns"] });
  };

  const persist = useMutation({
    mutationFn: async (): Promise<MarketingCampaign | null> => {
      const d = draftRef.current;
      if (!id) {
        return marketingAdminApi.createCampaign({
          name: d.name.trim(),
          templateId: d.templateId as string,
          subject: d.subject.trim(),
          preheader: d.preheader.trim(),
          audience: draftAudience(d),
        });
      }
      const patch = campaignPatch(d, campaign as MarketingCampaign);
      return Object.keys(patch).length ? marketingAdminApi.updateCampaign(id, patch) : null;
    },
  });

  const unschedule = useMutation({
    mutationFn: () => marketingAdminApi.unscheduleCampaign(id as string),
    onSuccess: (c) => {
      onSaved(c);
      setMode("schedule");
      toast.success("Unscheduled. It's a draft again, and nothing will be sent.");
    },
    onError: (err) => toast.error(describeMarketingError(marketingErrorOf(err))),
  });

  const whenIso = mode === "schedule" ? istInputToUtcIso(when) : null;
  const whenProblem = (() => {
    if (mode !== "schedule") return null;
    if (!whenIso) return "Pick a date and time.";
    const lead = Date.parse(whenIso) - Date.now();
    if (lead < MIN_LEAD_MS) return "Pick a time at least 5 minutes from now, or send it now.";
    if (lead > MAX_AHEAD_MS) return "Pick a time within 90 days.";
    return null;
  })();
  const campaignName = (campaign?.name ?? draft.name).trim();
  const confirmNeeded = serverWantsConfirm || (eligible ?? 0) > CONFIRM_NAME_ABOVE;
  const confirmOk = !confirmNeeded || confirmText.trim() === campaignName;

  const send = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error("Save the campaign first");
      if (dirty) {
        const saved = await persist.mutateAsync();
        if (saved) onSaved(saved);
      }
      const typed = confirmNeeded ? confirmText.trim() : undefined;
      return mode === "now"
        ? marketingAdminApi.launchCampaign(id, typed)
        : marketingAdminApi.scheduleCampaign(id, whenIso as string, typed);
    },
    onSuccess: (c) => {
      onSaved(c);
      if (c.status === "scheduled") {
        writeWizardMemory(c._id, { reached: 3 });
        toast.success(`Scheduled for ${formatIst(c.scheduledAt)} IST`);
      } else {
        forgetWizardMemory(c._id);
        toast.success(`"${c.name}" is sending`);
      }
      guard.bypass(() => navigate(campaignReportPath(c._id)));
    },
    onError: (err) => {
      const e = marketingErrorOf(err);
      if (e.code === "CONFIRM_NAME") setServerWantsConfirm(true);
      setSendError(e);
    },
  });

  const guard = useUnsavedChangesGuard(dirty && !persist.isPending && !send.isPending);

  // ---------- draft changes ----------

  const set = <K extends keyof CampaignDraft>(key: K, value: CampaignDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (fieldErrors[key as string]) setFieldErrors((e) => ({ ...e, [key]: "" }));
  };

  const chooseAudience = (choice: AudienceChoice) => {
    const listSource = choice.listSource ?? "saved";
    setDraft((d) => {
      if (d.kind === choice.kind && (choice.kind !== "contact_list" || d.listSource === listSource)) return d;
      if (choice.kind !== "contact_list") {
        // Keep what the new kind also takes (search, dates); the API refuses the rest.
        return { ...d, kind: choice.kind, filters: cleanFilters(choice.kind, d.filters) ?? {}, contactListId: null, listSource: "saved" };
      }
      // Each list card keeps its own pick: the uploaded file's list, or the saved one picked last.
      const contactListId =
        listSource === "upload"
          ? uploaded?.listId ?? null
          : savedPickRef.current ?? (d.kind === "contact_list" ? d.contactListId : null);
      return { ...d, kind: "contact_list", filters: {}, contactListId, listSource };
    });
    setStepError(null);
    if (fieldErrors.contactListId) setFieldErrors((e) => ({ ...e, contactListId: "" }));
    if (id) writeWizardMemory(id, { listSource: choice.kind === "contact_list" ? listSource : null });
  };

  const pickSavedList = (listId: string) => {
    savedPickRef.current = listId;
    set("contactListId", listId);
  };

  /** The uploaded file is saved as a list: it becomes the audience (saved on Next). */
  const onUploadSaved = (list: MarketingContactList, fileName: string) => {
    queryClient.invalidateQueries({ queryKey: ["marketing-contact-lists"] });
    queryClient.setQueryData(["marketing-contact-list", list._id], list);
    const info: SavedUpload = { listId: list._id, fileName };
    setUploaded(info);
    setDraft((d) => ({ ...d, kind: "contact_list", listSource: "upload", contactListId: list._id }));
    setFieldErrors((e) => ({ ...e, contactListId: "" }));
    setStepError(null);
    if (id) writeWizardMemory(id, { listSource: "upload", upload: info });
  };

  /** Replace file: back to choosing a file. The saved list stays on Contact lists. */
  const onUploadReplace = () => {
    setUploaded(null);
    setDraft((d) => (d.kind === "contact_list" && d.listSource === "upload" ? { ...d, contactListId: null } : d));
    if (id) writeWizardMemory(id, { upload: null });
  };

  const rememberPlace = (label: string | null) => {
    setPlaceLabel(label);
    if (id) writeWizardMemory(id, { placeLabel: label });
  };

  const pickTemplate = async (t: MarketingTemplateSummary) => {
    if (locked) return;
    set("templateId", t._id);
    let subject = t.subject;
    let preheader = "";
    try {
      const full = await queryClient.fetchQuery({
        queryKey: ["marketing-template", t._id],
        queryFn: () => marketingAdminApi.getTemplate(t._id),
        staleTime: 60_000,
      });
      subject = full.subject;
      preheader = full.preheader ?? "";
    } catch {
      // The thumbnail shows the error; the subject from the list is still good.
    }
    const d = draftRef.current;
    if (d.templateId !== t._id) return;
    const before = prefillRef.current;
    const untouched = (v: string, was: string | undefined) => !v.trim() || (was !== undefined && v === was);
    const takeSubject = untouched(d.subject, before?.subject);
    const takePreheader = untouched(d.preheader, before?.preheader);
    setDraft((cur) =>
      cur.templateId !== t._id
        ? cur
        : {
            ...cur,
            subject: takeSubject ? subject : cur.subject,
            preheader: takePreheader ? preheader : cur.preheader,
          }
    );
    prefillRef.current = { subject, preheader };
    setTemplateText(takeSubject && takePreheader ? null : { subject, preheader });
  };

  const fingerprint = reviewFingerprint(draft);
  const ticksValid = ticks.for === fingerprint;
  const tickSubject = ticksValid && ticks.subject;
  const tickTest = ticksValid && ticks.test;
  const setTick = (key: "subject" | "test", value: boolean) => {
    const next: Ticks = { subject: tickSubject, test: tickTest, [key]: value, for: fingerprint };
    setTicks(next);
    if (id) writeWizardMemory(id, { ticks: next });
  };

  // ---------- moving between steps ----------

  /** What stops the admin leaving step `s` forwards; null when it's fine. */
  const problemsAt = (s: WizardStep): Record<string, string> | null => {
    const errors: Record<string, string> = {};
    if (s === 0) {
      if (!draft.name.trim()) errors.name = "Add a name";
      if (!draft.templateId) errors.templateId = "Pick a template";
      else if (pickedTemplateArchived && !locked) errors.templateId = "This template is archived. Pick another one.";
      if (!draft.subject.trim()) errors.subject = "Add a subject";
    }
    if (s === 1 && draft.kind === "contact_list" && !draft.contactListId) {
      errors.contactListId = draft.listSource === "upload" ? "Upload a file and save it first" : "Pick a contact list";
    }
    if (s === 2 && !(tickSubject && tickTest)) errors.ticks = "Tick both checks to go on";
    return Object.keys(errors).length ? errors : null;
  };

  const goTo = async (target: WizardStep) => {
    setStepError(null);
    if (target <= step) {
      setStep(target);
      return;
    }
    // Every earlier step, not only this one: a reload can bring back an audience still
    // waiting for its file (2.6).
    for (let s = 0; s < target; s++) {
      const problems = problemsAt(clampStep(s));
      if (problems) {
        setFieldErrors(problems);
        setStep(clampStep(s));
        return;
      }
    }
    setFieldErrors({});
    if (!id || dirty) {
      try {
        const saved = await persist.mutateAsync();
        if (saved) {
          onSaved(saved);
          if (!id) {
            // Now it has an id: carry on at /:id/edit without a reload.
            writeWizardMemory(saved._id, { reached: target, placeLabel });
            justCreatedRef.current = true;
            setLoadedId(saved._id);
            setReached(target);
            setStep(target);
            guard.bypass(() => navigate(campaignEditPath(saved._id), { replace: true }));
            return;
          }
        }
      } catch (err) {
        const e = marketingErrorOf(err);
        setStepError(e);
        setFieldErrors(fieldErrorsOf(e));
        return;
      }
    }
    const nextReached = clampStep(Math.max(reached, target));
    setReached(nextReached);
    if (id) writeWizardMemory(id, { reached: nextReached });
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------- render ----------

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="px-2" asChild>
        <Link to={MARKETING_PATHS.campaigns} aria-label="Back to campaigns">
          <ArrowLeft className="h-4 w-4 sm:mr-1" />
          <span className="hidden sm:inline">Campaigns</span>
        </Link>
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-2xl font-sans font-extrabold tracking-tight sm:text-3xl">
        {draft.name.trim() || campaign?.name || (id ? "Campaign" : "New campaign")}
      </h1>
      {campaign && <CampaignStatusBadge status={campaign.status} pausedReason={campaign.pausedReason} />}
      {dirty && (
        <span className="text-xs font-medium text-amber-700" data-testid="dirty-marker">
          Unsaved changes
        </span>
      )}
    </div>
  );

  if (id && campaignQuery.error && !campaign) {
    return (
      <div className="space-y-4">
        {header}
        <MarketingErrorNotice error={marketingErrorOf(campaignQuery.error)} />
      </div>
    );
  }

  if (notEditable && campaign) {
    return (
      <div className="space-y-4">
        {header}
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertTitle>This campaign is {campaign.status} and can't be edited</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>Only a draft or a scheduled campaign can change. Duplicate it to send something like it again.</p>
            <Button size="sm" asChild>
              <Link to={campaignReportPath(campaign._id)}>Open the report</Link>
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {header}
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  const lockedNotice = locked && campaign && (
    <Alert className="border-blue-200 bg-blue-50" data-testid="locked-notice">
      <Lock className="h-4 w-4" />
      <AlertTitle>Scheduled for {formatIst(campaign.scheduledAt)} IST</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>Its template and audience are locked. Unschedule the campaign to change them.</span>
        <Button size="sm" variant="outline" onClick={() => unschedule.mutate()} disabled={unschedule.isPending}>
          {unschedule.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
          Unschedule
        </Button>
      </AlertDescription>
    </Alert>
  );

  const slug = campaign?.slug && campaign.name === draft.name.trim() ? campaign.slug : slugPreview(draft.name || "campaign");
  const filterLines =
    draft.kind === "contact_list"
      ? pickedList
        ? uploadSaved && uploaded
          ? [uploaded.fileName, `Saved as "${pickedList.name}"`]
          : [pickedList.name, `Source: ${pickedList.source || "—"}`]
        : ["No list picked"]
      : describeFilters(cleanFilters(draft.kind, draft.filters), placeLabel);
  const audienceLabel =
    draft.kind === "contact_list" ? (draft.listSource === "upload" ? "Uploaded file" : "Saved contact list") : audienceKindLabel(draft.kind);
  const currentChoice = audienceChoiceOf(draft.kind, draft.listSource);
  const estimate = overview.data && eligible !== undefined ? estimateSend(eligible, overview.data.today) : null;

  return (
    <div className="space-y-5 pb-20">
      {header}
      <Stepper step={step} reached={reached} onGo={goTo} disabled={persist.isPending || send.isPending} />

      {/* ---------- 1. Details ---------- */}
      {step === 0 && (
        <section className="space-y-6" aria-label="Details">
          {lockedNotice}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="campaign-name">Campaign name</Label>
              <Input
                id="campaign-name"
                value={draft.name}
                maxLength={CAMPAIGN_NAME_MAX}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Kochi job fair invite"
                aria-invalid={!!fieldErrors.name || undefined}
              />
              {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
              <p className="text-xs text-muted-foreground" data-testid="campaign-slug">
                Links will carry <code className="rounded bg-muted px-1 py-0.5">utm_campaign={slug}</code>
                {!campaign?.slug || campaign.name !== draft.name.trim() ? " (set when saved)" : ""}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Template</p>
                <p className="text-xs text-muted-foreground">Active templates only. The email is frozen from it when the campaign starts.</p>
              </div>
              {activeTemplates.length > 6 && (
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Find a template"
                    aria-label="Find a template"
                    className="pl-8"
                  />
                </div>
              )}
            </div>
            {fieldErrors.templateId && <p className="text-xs text-destructive">{fieldErrors.templateId}</p>}
            {pickedTemplateArchived && campaign?.template && !locked && (
              <Alert className="border-amber-300 bg-amber-50">
                <AlertDescription>
                  The template "{campaign.template.name}" is archived. Pick another one, or restore it on the Templates page.
                </AlertDescription>
              </Alert>
            )}
            {templates.isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-56" />
                ))}
              </div>
            ) : templates.error ? (
              <MarketingErrorNotice error={marketingErrorOf(templates.error)} />
            ) : !activeTemplates.length ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                No active templates.{" "}
                <Link className="font-medium text-primary underline" to={MARKETING_PATHS.templates}>
                  Make one first
                </Link>
                .
              </p>
            ) : (
              <div role="radiogroup" aria-label="Template" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {shownTemplates.map((t) => (
                  <TemplateOption
                    key={t._id}
                    template={t}
                    selected={t._id === draft.templateId}
                    disabled={locked}
                    onPick={() => pickTemplate(t)}
                  />
                ))}
                {!shownTemplates.length && <p className="text-sm text-muted-foreground">No template matches.</p>}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <MergeTagField
                id="campaign-subject"
                label="Subject"
                required
                value={draft.subject}
                onChange={(v) => set("subject", v)}
                maxLength={CAMPAIGN_SUBJECT_MAX}
                placeholder="Filled from the template"
                customVariables={templateVariables}
              />
              {fieldErrors.subject && <p className="text-xs text-destructive">{fieldErrors.subject}</p>}
            </div>
            <div>
              <MergeTagField
                id="campaign-preheader"
                label="Preheader"
                value={draft.preheader}
                onChange={(v) => set("preheader", v)}
                maxLength={CAMPAIGN_PREHEADER_MAX}
                hint="Optional. Shown after the subject in most inboxes."
                customVariables={templateVariables}
              />
              {fieldErrors.preheader && <p className="text-xs text-destructive">{fieldErrors.preheader}</p>}
            </div>
          </div>
          {templateText && (draft.subject !== templateText.subject || draft.preheader !== templateText.preheader) && (
            <p className="text-xs text-muted-foreground" data-testid="template-text-hint">
              This template's subject is "{templateText.subject}".{" "}
              <button
                type="button"
                className="font-medium text-primary underline"
                onClick={() => {
                  setDraft((d) => ({ ...d, subject: templateText.subject, preheader: templateText.preheader }));
                  prefillRef.current = templateText;
                  setTemplateText(null);
                }}
              >
                Use the template's subject and preheader
              </button>
            </p>
          )}
        </section>
      )}

      {/* ---------- 2. Audience ---------- */}
      {step === 1 && (
        <section className="space-y-5" aria-label="Audience">
          {lockedNotice}
          <div role="radiogroup" aria-label="Who gets it" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {AUDIENCE_CHOICES.map((k) => {
              const selected = currentChoice.key === k.key;
              return (
                <ChoiceCard
                  key={k.key}
                  selected={selected}
                  onSelect={() => chooseAudience(k)}
                  disabled={locked}
                  icon={<CheckCircle2 className={cn("h-4 w-4", !selected && "opacity-0")} />}
                  title={k.label}
                  body={k.description}
                  testId={`kind-${k.key}`}
                />
              );
            })}
          </div>
          <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
            <fieldset
              disabled={locked}
              className={cn("min-w-0 rounded-lg border p-4", locked && "pointer-events-none opacity-60")}
            >
              <legend className="px-1 text-sm font-semibold">
                {draft.kind === "contact_list" ? currentChoice.label : `Which ${audienceKindLabel(draft.kind).toLowerCase()}`}
              </legend>
              {draft.kind === "contact_list" && draft.listSource === "upload" ? (
                <UploadRecipientsPanel
                  template={fullTemplate}
                  templateLoading={!!draft.templateId && templateQuery.isLoading}
                  templateError={templateQuery.error}
                  campaignName={draft.name}
                  saved={uploadSaved ? uploaded : null}
                  savedList={audienceList}
                  onSaved={onUploadSaved}
                  onReplace={onUploadReplace}
                  error={fieldErrors.contactListId || undefined}
                />
              ) : draft.kind === "contact_list" ? (
                <div className="space-y-2">
                  <ContactListPicker value={draft.contactListId} onChange={pickSavedList} disabled={locked} />
                  {fieldErrors.contactListId && <p className="text-xs text-destructive">{fieldErrors.contactListId}</p>}
                </div>
              ) : (
                <AudienceFilters
                  kind={draft.kind}
                  value={draft.filters}
                  onChange={(filters) => set("filters", filters)}
                  placeLabel={placeLabel}
                  onPlaceLabelChange={rememberPlace}
                  disabled={locked}
                />
              )}
            </fieldset>
            <div className="lg:sticky lg:top-20 lg:self-start">
              <AudienceCountCard
                count={audienceIncomplete(spec) ? undefined : countQuery.data}
                loading={!audienceIncomplete(spec) && (countQuery.isFetching || debouncedKey !== specKey)}
                error={countQuery.error}
                spec={audienceIncomplete(spec) ? null : spec}
                emptyText={draft.listSource === "upload" ? "Save the file to see who gets it." : undefined}
              />
            </div>
          </div>
          <ColumnWarning warning={columnWarning} />
        </section>
      )}

      {/* ---------- 3. Review ---------- */}
      {step === 2 && <ColumnWarning warning={columnWarning} />}
      {step === 2 && (
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-label="Review">
          <div className="min-w-0 space-y-2">
            <p className="text-sm font-semibold">The email as it will be sent</p>
            {listAudience && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2"
                data-testid="recipient-switcher"
              >
                {reviewContacts.isLoading ? (
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading the list's people…
                  </span>
                ) : reviewContacts.error ? (
                  <span className="text-sm text-destructive">The list's people couldn't be loaded, so the tags show your own name.</span>
                ) : !recipient ? (
                  <span className="text-sm text-muted-foreground">This list has no one in it.</span>
                ) : (
                  <>
                    <div className="min-w-0 text-sm">
                      <p>
                        <span className="font-medium" data-testid="recipient-position">
                          Recipient {recipientAt + 1} of {reviewRecipients.length}
                        </span>
                        {(reviewContacts.data?.total ?? 0) > reviewRecipients.length && (
                          <span className="text-xs text-muted-foreground"> · the first {reviewRecipients.length} of {formatCount(reviewContacts.data?.total)}, by address</span>
                        )}
                      </p>
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-mono text-xs text-muted-foreground" data-testid="recipient-email">
                          {recipient.email}
                        </span>
                        {recipient.suppressed && (
                          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700">
                            Suppressed: won't be emailed
                          </Badge>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {renderQuery.isFetching && <Loader2 className="mr-1 h-4 w-4 animate-spin text-muted-foreground" aria-label="Rendering" />}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Previous recipient"
                        disabled={recipientAt === 0}
                        onClick={() => setRecipientIndex(recipientAt - 1)}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Next recipient"
                        disabled={recipientAt >= reviewRecipients.length - 1}
                        onClick={() => setRecipientIndex(recipientAt + 1)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
            {renderQuery.error ? (
              <MarketingErrorNotice error={marketingErrorOf(renderQuery.error)} />
            ) : templateQuery.error ? (
              <MarketingErrorNotice error={marketingErrorOf(templateQuery.error)} />
            ) : !renderQuery.data ? (
              <div className="flex items-center justify-center gap-2 rounded-md border py-24 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Rendering…
              </div>
            ) : (
              <EmailPreviewPanel
                result={renderQuery.data}
                device={device}
                onDeviceChange={setDevice}
                tagNote={recipient ? `Merge tags show recipient ${recipientAt + 1}'s values, or the fallback where a cell is empty.` : undefined}
              />
            )}
          </div>
          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <dl className="space-y-2 rounded-lg border p-4" data-testid="review-summary">
              <SummaryRow label="Audience">
                <span className="font-medium">{audienceLabel}</span>
                {filterLines.length ? (
                  <ul className="mt-0.5 space-y-0.5 text-xs text-muted-foreground">
                    {filterLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="block text-xs text-muted-foreground">Everyone who can get marketing email</span>
                )}
              </SummaryRow>
              <SummaryRow label="Will receive">
                <span className="font-semibold tabular-nums" data-testid="review-eligible">
                  {eligible === undefined ? <Loader2 className="inline h-3 w-3 animate-spin" /> : formatCount(eligible)}
                </span>{" "}
                people
              </SummaryRow>
              <SummaryRow label="From">{overview.data?.sender.from ?? "…"}</SummaryRow>
              <SummaryRow label="Reply-to">{overview.data?.sender.replyTo ?? "…"}</SummaryRow>
              <SummaryRow label="Links carry">
                <code className="break-all text-xs">utm_campaign={slug}</code>
              </SummaryRow>
              <SummaryRow label="Takes">
                <span className="font-medium" data-testid="review-estimate">
                  {estimate ? estimate.headline : "…"}
                </span>
                {estimate && <span className="block text-xs text-muted-foreground">{estimate.detail}</span>}
              </SummaryRow>
            </dl>
            {overview.data?.configProblem && (
              <Alert className="border-amber-300 bg-amber-50">
                <AlertTitle>The SES sender isn't set up yet — see Overview</AlertTitle>
                <AlertDescription>{overview.data.configProblem}</AlertDescription>
              </Alert>
            )}
            {checkIssues && (
              <EmailCheckSummary
                issues={checkIssues}
                checking={renderQuery.isFetching || closedJobs.checking}
                templatePath={draft.templateId ? templateEditPath(draft.templateId) : undefined}
              />
            )}
            <Button type="button" variant="outline" className="w-full" onClick={() => setTestOpen(true)}>
              <Send className="mr-1 h-4 w-4" /> Send test
            </Button>
            <fieldset className="space-y-2 rounded-lg border p-4" data-testid="review-checklist">
              <legend className="px-1 text-sm font-semibold">Before you go on</legend>
              <div className="flex items-start gap-2">
                <Checkbox id="tick-subject" checked={tickSubject} onCheckedChange={(v) => setTick("subject", v === true)} />
                <Label htmlFor="tick-subject" className="font-normal leading-tight">
                  Subject and links checked
                </Label>
              </div>
              <div className="flex items-start gap-2">
                <Checkbox id="tick-test" checked={tickTest} onCheckedChange={(v) => setTick("test", v === true)} />
                <Label htmlFor="tick-test" className="font-normal leading-tight">
                  Test email looked right
                </Label>
              </div>
              {fieldErrors.ticks && <p className="text-xs text-destructive">{fieldErrors.ticks}</p>}
            </fieldset>
          </div>
        </section>
      )}

      {/* ---------- 4. Send ---------- */}
      {step === 3 && (
        <section className="max-w-2xl space-y-5" aria-label="Send">
          {locked && campaign && (
            <Alert className="border-blue-200 bg-blue-50" data-testid="scheduled-banner">
              <CalendarClock className="h-4 w-4" />
              <AlertTitle>
                Scheduled for {formatIst(campaign.scheduledAt)} IST ({formatRelativeIst(campaign.scheduledAt)})
              </AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span>Change the time, send it now, or unschedule it to edit the template or audience.</span>
                <Button size="sm" variant="outline" onClick={() => unschedule.mutate()} disabled={unschedule.isPending}>
                  {unschedule.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                  Unschedule
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {overview.data?.configProblem && (
            <Alert className="border-amber-300 bg-amber-50">
              <AlertTitle>The SES sender isn't set up yet — see Overview</AlertTitle>
              <AlertDescription>{overview.data.configProblem}</AlertDescription>
            </Alert>
          )}
          <div role="radiogroup" aria-label="When" className="grid gap-2 sm:grid-cols-2">
            <ChoiceCard
              selected={mode === "now"}
              onSelect={() => {
                setMode("now");
                setSendError(null);
              }}
              icon={<Zap className="h-4 w-4" />}
              title="Send now"
              body={estimate ? `Starts within a minute. ${estimate.headline}.` : "Starts within a minute."}
              testId="mode-now"
            />
            <ChoiceCard
              selected={mode === "schedule"}
              onSelect={() => {
                setMode("schedule");
                setSendError(null);
              }}
              icon={<Clock className="h-4 w-4" />}
              title={locked ? "Change the time" : "Schedule"}
              body="Pick a date and time in India time (IST)."
              testId="mode-schedule"
            />
          </div>

          {mode === "schedule" && (
            <div className="space-y-1.5">
              <Label htmlFor="schedule-at">Date and time (IST)</Label>
              <Input
                id="schedule-at"
                type="datetime-local"
                step={60}
                value={when}
                min={utcToIstInput(Date.now() + MIN_LEAD_MS)}
                max={utcToIstInput(Date.now() + MAX_AHEAD_MS)}
                onChange={(e) => {
                  setWhen(e.target.value);
                  setSendError(null);
                }}
                className="w-full sm:w-64"
                aria-invalid={!!whenProblem || undefined}
              />
              {whenIso && !whenProblem && (
                <p className="text-xs text-muted-foreground" data-testid="schedule-summary">
                  {formatIst(whenIso, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true })}{" "}
                  IST, {formatRelativeIst(whenIso)}
                </p>
              )}
              {whenProblem && <p className="text-xs text-destructive">{whenProblem}</p>}
            </div>
          )}

          {confirmNeeded && (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4" data-testid="confirm-name-box">
              <Label htmlFor="confirm-name">Type the campaign name to confirm</Label>
              <p className="text-xs text-amber-900">
                This campaign goes to {formatCount(eligible ?? sendError?.details?.eligible)} people. Type{" "}
                <strong className="break-all">{campaignName}</strong> to confirm.
              </p>
              <Input
                id="confirm-name"
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value);
                  if (sendError?.code === "CONFIRM_NAME") setSendError(null);
                }}
                autoComplete="off"
                spellCheck={false}
                className="bg-background"
              />
            </div>
          )}

          {eligible === 0 && (
            <p className="text-sm text-destructive">Nobody would get this campaign. Change the audience first.</p>
          )}

          {sendError && (
            <div className="space-y-2" data-testid="send-error">
              <MarketingErrorNotice error={sendError} />
              {sendError.code === "NOT_LAUNCHABLE" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    setSendError(null);
                    await campaignQuery.refetch();
                    setLoadedId(null);
                  }}
                >
                  Reload the campaign
                </Button>
              )}
            </div>
          )}

          <Button
            size="lg"
            className="w-full sm:w-auto"
            data-testid="send-button"
            onClick={() => {
              setSendError(null);
              // Details and Audience again: a reload can bring back an audience still waiting for its file.
              for (const s of [0, 1] as WizardStep[]) {
                const problems = problemsAt(s);
                if (problems) {
                  setFieldErrors(problems);
                  setStep(s);
                  return;
                }
              }
              send.mutate();
            }}
            disabled={send.isPending || counting || !!whenProblem || !confirmOk || eligible === 0 || !id}
          >
            {send.isPending || counting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : mode === "now" ? (
              <Zap className="mr-2 h-4 w-4" />
            ) : (
              <CalendarClock className="mr-2 h-4 w-4" />
            )}
            {mode === "now"
              ? eligible !== undefined
                ? `Send now to ${formatCount(eligible)} people`
                : "Send now"
              : locked
                ? "Save the new time"
                : "Schedule"}
          </Button>
        </section>
      )}

      {stepError && step < 3 && <MarketingErrorNotice error={stepError} />}

      {/* In the page flow, not fixed: the development build's Debug panel sits bottom-right. */}
      <div className="border-t pt-4">
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => goTo(clampStep(step - 1))}
            disabled={step === 0 || persist.isPending || send.isPending}
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          {step === 1 && !audienceIncomplete(spec) && (
            // Below lg the count card sits under a long filter list: keep the number in view.
            <span className="min-w-0 truncate text-sm text-muted-foreground lg:hidden" data-testid="nav-eligible">
              Will receive <span className="font-semibold text-foreground tabular-nums">{formatCount(eligible)}</span>
            </span>
          )}
          {step < 3 && (
            <Button
              type="button"
              onClick={() => goTo(clampStep(step + 1))}
              disabled={persist.isPending || (step === 2 && !(tickSubject && tickTest))}
              data-testid="next-button"
            >
              {persist.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {!id && step === 0 ? "Save and continue" : "Next"}
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <TestSendDialog
        open={testOpen}
        onOpenChange={setTestOpen}
        defaultTo={user?.email ? [user.email] : []}
        buildRequest={(to) => ({
          templateId: draft.templateId as string,
          subject: draft.subject,
          preheader: draft.preheader,
          to,
          // A list audience: the recipient shown on Review (2.6). {{email}} stays the test address.
          ...(recipientVars ? { vars: recipientVars } : {}),
        })}
        blockedReason={!draft.templateId ? "Pick a template first." : !draft.subject.trim() ? "Add a subject first." : null}
        mergeTagNote={
          recipient
            ? `The merge tags show recipient ${recipientAt + 1}'s values (${recipient.email}), and {{email}} shows the address you send to.`
            : null
        }
      />
      <LeaveGuardDialog open={guard.blocked} onStay={guard.cancel} onLeave={guard.proceed} what="the changes to this campaign" />
    </div>
  );
}
