// The wizard's "Upload a file" audience (docs/email-marketing-ses 2.6, locked 23 and 47),
// in the page flow rather than a dialog:
// 1. the template's columns and its sample file (.xlsx or .csv);
// 2. the filled file: an .xlsx becomes CSV here, then the server reads it for the
//    template (POST /contact-lists/preview with templateId, nothing saved);
// 3. what the server found: the counts, the columns matched, missing and ignored, empty
//    cells, cut values and the first rows;
// 4. the consent record, and Save: POST /contact-lists with the same CSV and templateId.
// The saved list becomes the audience; the panel then shows a summary with Replace file.
// The browser never counts or matches anything: the server's answer is the only truth.
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, AlertTriangle, Check, CheckCircle2, ExternalLink, FileSpreadsheet, Loader2, RefreshCw } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type {
  ContactListFields,
  ContactListPreview,
  ContactSampleRow,
  MarketingContactList,
  MarketingTemplate,
  TemplateColumn,
} from "@/types/marketing";
import { formatCount } from "./audience";
import { ContactListConsentFields } from "./ContactListConsentFields";
import { ContactListPreviewStats } from "./ContactListPreviewStats";
import {
  EMPTY_LIST_FIELDS,
  LIST_NAME_MAX,
  checkListFields,
  listSaveNotice,
  nameFromFile,
  serverListFieldErrors,
  type ListFieldErrors,
} from "./contactListForm";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { formatBytes } from "./marketingText";
import { contactListPath } from "./paths";
import { SpreadsheetError, UPLOAD_ACCEPT, UPLOAD_MAX_BYTES, emptyCellText, spreadsheetToCsvFile } from "./sampleFile";
import { SampleDownloadButtons, TemplateColumnChips } from "./TemplateColumnChips";

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

/** "Kochi job fair – anjali-leads.xlsx", or the file's name alone without a campaign name. */
function defaultListName(campaignName: string, fileName: string): string {
  const name = campaignName.trim();
  return (name ? `${name} – ${fileName}` : nameFromFile(fileName)).slice(0, LIST_NAME_MAX);
}

/** What every email does for a column the file lacks. */
function missingOutcome(column: TemplateColumn | undefined): string {
  if (!column || (!column.mixed && !column.fallback)) return "It is left blank in every email.";
  if (column.mixed) return "Every email uses the fallback written in each place.";
  return `Every email uses "${column.fallback}" there.`;
}

function cellOf(row: ContactSampleRow, column: string): string {
  if (column === "email") return row.email;
  if (column === "firstName") return row.firstName ?? "";
  if (column === "lastName") return row.lastName ?? "";
  return row.fields?.[column] ?? "";
}

function PanelStep({ n, title, children, testId }: { n: number; title: string; children: React.ReactNode; testId?: string }) {
  return (
    <section className="space-y-3" aria-label={title} data-testid={testId}>
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary text-xs text-primary">{n}</span>
        {title}
      </h3>
      <div className="space-y-3 sm:pl-8">{children}</div>
    </section>
  );
}

function ColumnReport({ preview, columns }: { preview: ContactListPreview; columns: TemplateColumn[] }) {
  const byName = new Map(columns.map((c) => [c.name, c]));
  const { matched, missing } = preview.columns;
  const ignored = preview.columns.ignored.filter((h) => h.trim());
  // Empty cells matter only where the template uses the column.
  const empties = matched.filter((n) => n !== "email" && byName.has(n) && (preview.emptyCounts[n] ?? 0) > 0);

  return (
    <div className="space-y-3" data-testid="column-report">
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Columns</p>
        <ul className="flex flex-wrap gap-1.5" aria-label="Columns in the file">
          {matched.map((n) => (
            <li
              key={`m-${n}`}
              data-testid="column-matched"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs text-emerald-800"
            >
              <Check className="h-3 w-3" aria-hidden /> {n}
              <span className="sr-only"> (read)</span>
            </li>
          ))}
          {missing.map((n) => (
            <li
              key={`x-${n}`}
              data-testid="column-missing"
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-xs text-amber-900"
            >
              <AlertTriangle className="h-3 w-3" aria-hidden /> {n}
              <span className="sr-only"> (not in the file)</span>
            </li>
          ))}
          {ignored.map((n, i) => (
            <li
              key={`i-${i}-${n}`}
              data-testid="column-ignored"
              className="max-w-[12rem] truncate rounded-full border bg-muted px-2 py-0.5 text-xs text-muted-foreground"
              title={`${n}: not used by this template, ignored`}
            >
              {n}
              <span className="sr-only"> (ignored)</span>
            </li>
          ))}
        </ul>
        {ignored.length > 0 && (
          <p className="text-xs text-muted-foreground" data-testid="columns-ignored-note">
            Grey columns aren't used by this template and are ignored.
          </p>
        )}
      </div>
      {missing.length > 0 && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="columns-missing-note">
          {missing.map((n) => (
            <p key={n}>
              Not in the file: <code className="font-mono">{n}</code>. {missingOutcome(byName.get(n))}
            </p>
          ))}
        </div>
      )}
      {empties.length > 0 && (
        <ul className="space-y-0.5 text-sm" data-testid="empty-cells">
          {empties.map((n) => (
            <li key={n}>
              <code className="font-mono">{n}</code> is empty in {plural(preview.emptyCounts[n], "row", "rows")} →{" "}
              {emptyCellText(byName.get(n) as TemplateColumn)}
            </li>
          ))}
        </ul>
      )}
      {preview.truncated > 0 && (
        <p className="text-sm text-amber-900" data-testid="truncated-note">
          {preview.truncated === 1 ? "1 value was" : `${formatCount(preview.truncated)} values were`} cut to 500 characters.
        </p>
      )}
    </div>
  );
}

function SampleRows({ preview }: { preview: ContactListPreview }) {
  if (!preview.sample.length) return null;
  const columns = preview.columns.matched;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">
        The first {preview.sample.length === 1 ? "row" : `${preview.sample.length} rows`}
        <span className="font-normal text-muted-foreground"> · as they will be saved</span>
      </p>
      <div className="rounded-md border">
        <Table data-testid="sample-table">
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c} className="whitespace-nowrap font-mono text-xs">
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {preview.sample.map((row) => (
              <TableRow key={row.line} data-testid="sample-row">
                {columns.map((c) => {
                  const value = cellOf(row, c);
                  return (
                    <TableCell key={c} className={cn("max-w-[14rem] truncate text-sm", c === "email" && "font-mono text-xs")} title={value || undefined}>
                      {value || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export interface SavedUpload {
  listId: string;
  fileName: string;
}

export function UploadRecipientsPanel({
  template,
  templateLoading,
  templateError,
  campaignName,
  saved,
  savedList,
  onSaved,
  onReplace,
  error,
}: {
  /** The campaign's template, with its columns. */
  template: MarketingTemplate | undefined;
  templateLoading?: boolean;
  templateError?: unknown;
  campaignName: string;
  /** The upload already saved for this campaign: the panel shows its summary. */
  saved: SavedUpload | null;
  savedList?: MarketingContactList;
  onSaved: (list: MarketingContactList, fileName: string) => void;
  onReplace: () => void;
  /** Why Next is refused (nothing saved yet). */
  error?: string;
}) {
  const [source, setSource] = useState<File | null>(null);
  const [csv, setCsv] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [preview, setPreview] = useState<ContactListPreview | null>(null);
  const [fields, setFields] = useState<ContactListFields>(EMPTY_LIST_FIELDS);
  const [nameTyped, setNameTyped] = useState(false);
  const [attest, setAttest] = useState(false);
  const [errors, setErrors] = useState<ListFieldErrors>({});
  const [dragging, setDragging] = useState(false);
  const runRef = useRef(0);
  const templateId = template?._id ?? null;
  const columns = template?.columns ?? [];

  const check = useMutation({
    mutationFn: (file: File) => marketingAdminApi.previewContactList(file, templateId),
  });
  const save = useMutation({
    mutationFn: () => marketingAdminApi.createContactList(csv as File, fields, templateId),
    onSuccess: (list) => {
      toast.success(`Saved "${list.name}": ${formatCount(list.counts.valid)} addresses`);
      onSaved(list, source?.name ?? list.name);
      clearFile();
    },
    onError: (err) => setErrors(serverListFieldErrors(marketingErrorOf(err))),
  });

  function clearFile() {
    runRef.current += 1;
    setSource(null);
    setCsv(null);
    setFileError(null);
    setConverting(false);
    setPreview(null);
    setFields(EMPTY_LIST_FIELDS);
    setNameTyped(false);
    setAttest(false);
    setErrors({});
    check.reset();
    save.reset();
  }

  const choose = async (f: File | null | undefined) => {
    if (!f) return;
    const run = ++runRef.current;
    check.reset();
    save.reset();
    setFileError(null);
    setPreview(null);
    setErrors({});
    setSource(f);
    setCsv(null);
    if (f.size > UPLOAD_MAX_BYTES) {
      setFileError(`${f.name} is ${formatBytes(f.size)}. A file can be at most 5 MB: split it into smaller files.`);
      return;
    }
    setConverting(true);
    let file: File;
    try {
      file = await spreadsheetToCsvFile(f);
    } catch (err) {
      if (run !== runRef.current) return;
      setConverting(false);
      setFileError(err instanceof SpreadsheetError ? err.message : `${f.name} couldn't be read. Save it as .xlsx or CSV.`);
      return;
    }
    if (run !== runRef.current) return;
    setConverting(false);
    if (file.size > UPLOAD_MAX_BYTES) {
      setFileError(`As CSV, ${f.name} is ${formatBytes(file.size)}. A file can be at most 5 MB: split it into smaller files.`);
      return;
    }
    setCsv(file);
    check.mutate(file, {
      // Only the latest file's answer lands (react-query keeps the last call's callbacks).
      onSuccess: (p) => {
        setPreview(p);
        if (!nameTyped) setFields((prev) => ({ ...prev, name: defaultListName(campaignName, f.name) }));
      },
    });
  };

  const setField = (key: keyof ContactListFields, value: string) => {
    if (key === "name") setNameTyped(true);
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = () => {
    const problems = checkListFields(fields, attest);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    save.mutate();
  };

  // ---------- saved: the summary ----------

  if (saved) {
    return (
      <div className="space-y-3" data-testid="upload-summary">
        <div className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 sm:flex-row sm:items-center">
          <CheckCircle2 className="hidden h-5 w-5 shrink-0 text-emerald-600 sm:block" aria-hidden />
          <div className="min-w-0 flex-1 text-sm">
            <p data-testid="upload-summary-line">
              <span className="break-all font-medium">{saved.fileName}</span>
              {" · "}
              {savedList ? plural(savedList.counts.valid, "contact", "contacts") : <Loader2 className="inline h-3 w-3 animate-spin" />}
              {" · saved as a contact list"}
            </p>
            {savedList && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                "{savedList.name}"
                {savedList.counts.suppressed > 0 && ` · ${plural(savedList.counts.suppressed, "address is", "addresses are")} suppressed and won't be emailed`}
                {" · "}
                <Link
                  to={contactListPath(saved.listId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-2 hover:underline"
                >
                  Open the list <ExternalLink className="h-3 w-3" aria-hidden />
                </Link>
              </p>
            )}
          </div>
          <Button type="button" variant="outline" size="sm" className="self-start sm:self-auto" onClick={onReplace} data-testid="replace-file">
            <RefreshCw className="mr-1 h-4 w-4" /> Replace file
          </Button>
        </div>
      </div>
    );
  }

  // ---------- not saved yet: sample, file, check, consent ----------

  const reading = converting || check.isPending;
  const saveNotice = listSaveNotice(save.error ? marketingErrorOf(save.error) : null);

  return (
    <div className="space-y-6" data-testid="upload-panel">
      <PanelStep n={1} title="Get the sample file" testId="upload-sample">
        {templateLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : templateError ? (
          <MarketingErrorNotice error={marketingErrorOf(templateError)} />
        ) : !template ? (
          <p className="text-sm text-muted-foreground">Pick a template on Details first.</p>
        ) : !columns.length ? (
          <p className="text-sm text-muted-foreground">
            This template was saved before uploads existed. Open it under Templates and save it again to get its sample file.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {columns.length === 1
                ? "This template has no variables, so the file needs only an email column. One person per row."
                : `"${template.name}" needs these columns. One person per row.`}
            </p>
            <TemplateColumnChips columns={columns} />
            <SampleDownloadButtons template={{ name: template.name, columns }} />
          </>
        )}
      </PanelStep>

      <PanelStep n={2} title="Upload the filled file" testId="upload-file">
        <label
          htmlFor="recipients-file"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void choose(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed px-4 text-center transition-colors",
            source ? "py-4" : "py-7",
            dragging ? "border-primary bg-primary/5" : "border-input hover:border-primary/60",
            reading && "pointer-events-none opacity-70"
          )}
          data-testid="upload-dropzone"
        >
          {reading ? (
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" aria-hidden />
          ) : (
            <FileSpreadsheet className="h-7 w-7 text-muted-foreground" aria-hidden />
          )}
          <span className="font-medium">
            {reading
              ? `Reading ${source?.name ?? "the file"}…`
              : source
                ? "Choose another file, or drop it here"
                : "Choose an Excel (.xlsx) or CSV file, or drop it here"}
          </span>
          <span className="text-xs text-muted-foreground">At most 5 MB and 50,000 rows. Only the first sheet of an Excel file is read.</span>
        </label>
        <input
          id="recipients-file"
          type="file"
          accept={UPLOAD_ACCEPT}
          className="sr-only"
          disabled={reading || save.isPending}
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Clear it, so choosing the same file again reads it again.
            e.target.value = "";
            void choose(f);
          }}
        />
        {fileError && (
          <Alert variant="destructive" role="alert" data-testid="upload-file-error">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="break-words">{fileError}</AlertTitle>
          </Alert>
        )}
        {check.error && <MarketingErrorNotice error={marketingErrorOf(check.error)} />}
      </PanelStep>

      {preview && source && (
        <PanelStep n={3} title="Check" testId="upload-check">
          <p className="break-all text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{source.name}</span> · {plural(preview.total, "row", "rows")}
          </p>
          <ContactListPreviewStats preview={preview} />
          <ColumnReport preview={preview} columns={columns} />
          <SampleRows preview={preview} />
        </PanelStep>
      )}

      {preview && preview.valid > 0 && (
        <PanelStep n={4} title="Consent, then save" testId="upload-consent">
          <p className="text-sm text-muted-foreground">
            The file is saved as a contact list with this record, and the campaign goes to it. Only people who asked to hear from
            FitMyJob: bought, rented or scraped lists are never allowed.
          </p>
          <ContactListConsentFields
            fields={fields}
            onFieldChange={setField}
            attest={attest}
            onAttestChange={(v) => {
              setAttest(v);
              setErrors((prev) => ({ ...prev, attest: undefined }));
            }}
            errors={errors}
            disabled={save.isPending}
          />
          {saveNotice && <MarketingErrorNotice error={saveNotice} />}
          <Button type="button" onClick={submit} disabled={save.isPending || reading} data-testid="upload-save" className="w-full sm:w-auto">
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save {plural(preview.valid, "recipient", "recipients")}
          </Button>
        </PanelStep>
      )}

      {error && (
        <p className="text-sm text-destructive" data-testid="upload-required">
          {error}
        </p>
      )}
    </div>
  );
}
