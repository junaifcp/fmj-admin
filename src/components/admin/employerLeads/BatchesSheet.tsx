// Meta employer leads 2.1: the upload history (file, who, when, counts). A row filters
// the leads table to that upload.
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { AdLeadBatch } from "@/types/employerAdLeads";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import { importPlan } from "./employerLeadsFormat";

const BatchesSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  onPick: (batch: AdLeadBatch) => void;
}> = ({ open, onClose, onPick }) => {
  const [page, setPage] = React.useState(1);
  const q = useQuery({
    queryKey: employerAdLeadKeys.batches(page),
    queryFn: () => employerAdLeadsApi.batches(page, 20),
    enabled: open,
    placeholderData: (prev) => prev,
  });
  const totalPages = q.data?.meta.totalPages ?? 1;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Uploads</SheetTitle>
          <SheetDescription>Each import, newest first. Pick one to see only its leads.</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 pt-4">
          {q.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{q.error instanceof Error ? q.error.message : "Could not load the uploads"}</AlertDescription>
            </Alert>
          ) : q.isPending ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
          ) : q.data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No uploads yet.</p>
          ) : (
            q.data.items.map((b) => {
              const p = importPlan(b.counts);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onPick(b)}
                  className="w-full rounded border p-3 text-left text-sm hover:bg-muted"
                >
                  <div className="font-medium break-all">{b.fileName}</div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDateTime(b.uploadedAt)} · {b.uploadedBy.name}
                  </div>
                  <div className="mt-1 text-xs">
                    {b.counts.total} rows · {p.added + p.merged} imported
                    {p.folded ? ` · ${p.folded} same phone` : ""} · {p.skipped} skipped
                  </div>
                </button>
              );
            })
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default BatchesSheet;
