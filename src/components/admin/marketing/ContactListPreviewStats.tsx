// What the server read in a contact-list file (docs/email-marketing-ses 2.5): the count
// tiles, the invalid rows, and a stop when nobody can be emailed. Shared by the Import
// list dialog (2.5) and the wizard's Upload a file panel (2.6). The server's numbers are
// the only ones shown.
import React from "react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { ContactListPreview } from "@/types/marketing";
import { formatCount } from "./audience";

function Stat({ label, value, note, testId, strong }: { label: string; value: number; note?: string; testId: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-md border p-3", strong && "border-primary/40 bg-primary/5")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-xl font-semibold tabular-nums", strong && "text-primary")} data-testid={testId}>
        {formatCount(value)}
      </p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export function ContactListPreviewStats({ preview }: { preview: ContactListPreview }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Will be saved" value={preview.valid} note="valid, unique addresses" testId="preview-valid" strong />
        <Stat label="Already suppressed" value={preview.suppressed} note="saved, never emailed" testId="preview-suppressed" />
        <Stat label="Rows in the file" value={preview.total} testId="preview-total" />
        <Stat label="Duplicates" value={preview.duplicates} note="dropped" testId="preview-duplicates" />
        <Stat label="Role addresses" value={preview.roleAddresses} note="dropped (noreply@, postmaster@…)" testId="preview-role" />
        <Stat label="Invalid" value={preview.invalidCount} note="dropped" testId="preview-invalid" />
      </div>
      {preview.invalid.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Invalid rows
            {preview.invalidCount > preview.invalid.length && (
              <span className="font-normal text-muted-foreground">
                {" "}
                · the first {formatCount(preview.invalid.length)} of {formatCount(preview.invalidCount)}
              </span>
            )}
          </p>
          <div className="max-h-56 overflow-y-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Line</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead className="w-px whitespace-nowrap">Problem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.invalid.map((r) => (
                  <TableRow key={`${r.line}-${r.value}`} data-testid="invalid-row">
                    <TableCell className="tabular-nums">{r.line}</TableCell>
                    <TableCell className="max-w-0 truncate font-mono text-xs" title={r.value}>
                      {r.value || <span className="font-sans italic text-muted-foreground">empty</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{r.reason === "missing" ? "No address" : "Not a valid address"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
      {preview.valid === 0 && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>No address in this file can be emailed.</AlertTitle>
          <AlertDescription>Fix the file and choose it again.</AlertDescription>
        </Alert>
      )}
    </>
  );
}
