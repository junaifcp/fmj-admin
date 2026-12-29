// Meta employer leads 2.1: upload a Meta lead export. Choosing a file runs a dry run;
// the preview shows every row with its status; Import sends the same file for real.
// Employer lead conversion 4.1: with a backend that plans each row, the preview says what
// the row will do (Will do, Job title, Place, Why not) and the chips filter by plan. An
// older backend sends no plan, and the preview is the one from before.
import React from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { employerAdLeadsApi } from "@/api/employerAdLeads";
import type { AdLeadRowStatus, AdLeadUploadResult, RowPlan } from "@/types/employerAdLeads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import {
  AD_TONE_CLASSES,
  fileProblem,
  hasPlans,
  importDoneToast,
  importPlan,
  importSummary,
  PLAN_ORDER,
  planCounts,
  planPill,
  planStrip,
  planSummary,
  roleCityLine,
  ROW_STATUS_ORDER,
  rowStatusPill,
  whyNot,
} from "./employerLeadsFormat";

const errText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Try again.");

const PreviewTable: React.FC<{ result: AdLeadUploadResult; filter: AdLeadRowStatus | null }> = ({
  result,
  filter,
}) => {
  const rows = filter ? result.rows.filter((r) => r.status === filter) : result.rows;
  return (
    <div className="max-h-[420px] overflow-auto rounded border">
      <Table>
        <TableHeader className="sticky top-0 bg-background">
          <TableRow>
            <TableHead className="w-16">Row</TableHead>
            <TableHead>Company · role · city</TableHead>
            <TableHead>Received</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const pill = rowStatusPill(r.status);
            return (
              <TableRow key={`${r.row}-${r.metaLeadId ?? ""}`}>
                <TableCell className="text-muted-foreground">{r.row}</TableCell>
                <TableCell className="min-w-[180px]">
                  <div className="font-medium">{r.companyName || "Company not given"}</div>
                  <div className="text-xs text-muted-foreground">{roleCityLine(r)}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">{fmtDateTime(r.submittedAt)}</TableCell>
                <TableCell>
                  <Badge className={AD_TONE_CLASSES[pill.tone]}>{pill.label}</Badge>
                </TableCell>
                <TableCell className="min-w-[160px] text-sm text-muted-foreground">{r.message ?? ""}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

/** The preview once the backend plans each row (employer lead conversion 4.1). */
const PlanPreviewTable: React.FC<{ result: AdLeadUploadResult; filter: RowPlan | null }> = ({ result, filter }) => {
  const rows = filter ? result.rows.filter((r) => r.plan === filter) : result.rows;
  return (
    <div className="max-h-[420px] overflow-auto rounded border">
      <Table>
        <TableHeader className="sticky top-0 bg-background">
          <TableRow>
            <TableHead className="w-16">Row</TableHead>
            <TableHead>Company · role · city</TableHead>
            <TableHead>Received</TableHead>
            <TableHead>Will do</TableHead>
            <TableHead>Job title</TableHead>
            <TableHead>Place</TableHead>
            <TableHead>Why not</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const pill = r.plan ? planPill(r.plan) : rowStatusPill(r.status);
            const others = r.otherRoles ?? [];
            // A ready row's note says who it matched ("Already on FitMyJob …").
            const note = (r.plan === "convert" || r.plan === "add_job") && r.message ? r.message : null;
            return (
              <TableRow key={`${r.row}-${r.metaLeadId ?? ""}`}>
                <TableCell className="text-muted-foreground">{r.row}</TableCell>
                <TableCell className="min-w-[150px]">
                  <div className="font-medium">{r.companyName || "Company not given"}</div>
                  <div className="text-xs text-muted-foreground">{roleCityLine(r)}</div>
                </TableCell>
                <TableCell className="min-w-[110px] text-sm">{fmtDateTime(r.submittedAt)}</TableCell>
                <TableCell className="min-w-[160px]">
                  {/* The longest label wraps: a square corner reads better on two lines. */}
                  <Badge className={`rounded-md ${AD_TONE_CLASSES[pill.tone]}`}>{pill.label}</Badge>
                  {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
                </TableCell>
                <TableCell className="min-w-[110px] text-sm">
                  {r.title || <span className="text-muted-foreground">—</span>}
                  {others.length > 0 && (
                    <div className="text-xs text-muted-foreground" title={others.join(", ")}>
                      Also asked for: {others.join(", ")}
                    </div>
                  )}
                </TableCell>
                <TableCell className="min-w-[110px] text-sm">
                  {r.place || <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="min-w-[150px] text-sm text-muted-foreground">{whyNot(r)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

const UploadCard: React.FC<{ onImported: () => void }> = ({ onImported }) => {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<AdLeadUploadResult | null>(null);
  const [filter, setFilter] = React.useState<AdLeadRowStatus | null>(null);
  const [planFilter, setPlanFilter] = React.useState<RowPlan | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setFilter(null);
    setPlanFilter(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const check = useMutation({
    mutationFn: (f: File) => employerAdLeadsApi.upload(f, true),
    onSuccess: (result, f) => {
      setFile(f);
      setPreview(result);
      setFilter(null);
      setPlanFilter(null);
    },
    onError: (e) => {
      toast.error("Could not read this file", { description: errText(e) });
      reset();
    },
  });

  const run = useMutation({
    mutationFn: (f: File) => employerAdLeadsApi.upload(f, false),
    onSuccess: (result) => {
      // `queued` says whether the ready rows are being converted, or conversion is off.
      const t = importDoneToast(result);
      toast.success(t.title, { description: t.description });
      reset();
      onImported();
    },
    onError: (e) => toast.error("Import failed", { description: errText(e) }),
  });

  const choose = (f: File | null | undefined) => {
    if (!f) return;
    const problem = fileProblem(f);
    if (problem) {
      toast.error(problem);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    check.mutate(f);
  };

  const plan = preview ? importPlan(preview.counts) : null;
  const planned = !!preview && hasPlans(preview);
  const perPlan = preview && planned ? planCounts(preview.rows) : null;
  const busy = check.isPending || run.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload Meta leads</CardTitle>
        <CardDescription>
          Download the leads from Meta (.xlsx or .csv) and add the file here. You see every row before anything is
          saved. Rows already imported are skipped, so overlapping dates are fine.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          id="employer-leads-file"
          onChange={(e) => choose(e.target.files?.[0])}
          disabled={busy}
        />

        {!preview && (
          <label
            htmlFor="employer-leads-file"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!busy) choose(e.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              dragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:bg-muted/50"
            } ${busy ? "pointer-events-none opacity-60" : ""}`}
          >
            {check.isPending ? (
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="h-8 w-8 text-muted-foreground" />
            )}
            <span className="font-medium">{check.isPending ? "Checking the file…" : "Drop the file here or choose one"}</span>
            <span className="text-xs text-muted-foreground">.xlsx or .csv · up to 5 MB · 2,000 rows</span>
          </label>
        )}

        {preview && plan && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{preview.fileName}</span>
                <span className="text-muted-foreground">· {preview.counts.total} rows</span>
              </div>
              <Button variant="ghost" size="sm" onClick={reset} disabled={run.isPending}>
                <X className="mr-1 h-4 w-4" />
                Cancel
              </Button>
            </div>

            {perPlan ? (
              <>
                <p className="text-sm font-medium" data-testid="plan-strip">
                  {planStrip(preview.rows)}
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Show rows by what they will do">
                  <Button
                    variant={planFilter === null ? "default" : "outline"}
                    size="sm"
                    className="h-8"
                    onClick={() => setPlanFilter(null)}
                  >
                    All {preview.counts.total}
                  </Button>
                  {PLAN_ORDER.filter((p) => perPlan[p] > 0).map((p) => (
                    <Button
                      key={p}
                      variant={planFilter === p ? "default" : "outline"}
                      size="sm"
                      className="h-8"
                      onClick={() => setPlanFilter(planFilter === p ? null : p)}
                    >
                      {planPill(p).label} {perPlan[p]}
                    </Button>
                  ))}
                </div>
                <PlanPreviewTable result={preview} filter={planFilter} />
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Show rows by status">
                  <Button
                    variant={filter === null ? "default" : "outline"}
                    size="sm"
                    className="h-8"
                    onClick={() => setFilter(null)}
                  >
                    All {preview.counts.total}
                  </Button>
                  {ROW_STATUS_ORDER.filter((s) => preview.counts[s] > 0).map((s) => (
                    <Button
                      key={s}
                      variant={filter === s ? "default" : "outline"}
                      size="sm"
                      className="h-8"
                      onClick={() => setFilter(filter === s ? null : s)}
                    >
                      {rowStatusPill(s).label} {preview.counts[s]}
                    </Button>
                  ))}
                </div>
                <PreviewTable result={preview} filter={filter} />
              </>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {planned ? planSummary(preview.rows) : importSummary(preview.counts)}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={reset} disabled={run.isPending}>
                  Cancel
                </Button>
                <Button onClick={() => file && run.mutate(file)} disabled={!plan.canImport || run.isPending || !file}>
                  {run.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {plan.buttonLabel}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default UploadCard;
