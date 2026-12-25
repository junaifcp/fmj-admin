// A template's upload columns as chips, and the sample-file buttons
// (docs/email-marketing-ses 2.6, locked 47). Used by the template editor's Variables
// card and the wizard's Upload a file panel.
import React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TemplateColumn } from "@/types/marketing";
import { downloadSampleCsv, downloadSampleXlsx, emptyCellText, type SampleTemplate } from "./sampleFile";

export function TemplateColumnChips({ columns, className }: { columns: TemplateColumn[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Columns of the upload file">
      {columns.map((c) => (
        <li
          key={c.name}
          data-testid="column-chip"
          title={c.name === "email" ? "Required on every row" : `An empty cell: ${emptyCellText(c)}`}
          className={cn(
            "rounded-full border px-2 py-0.5 font-mono text-xs",
            c.name === "email" ? "border-primary/40 bg-primary/5 text-primary" : "bg-background"
          )}
        >
          {c.name}
          {c.name === "email" && <span className="font-sans text-[11px]"> · required</span>}
        </li>
      ))}
    </ul>
  );
}

export function SampleDownloadButtons({
  template,
  disabled,
  size = "sm",
}: {
  template: SampleTemplate | null;
  disabled?: boolean;
  size?: "sm" | "default";
}) {
  const off = disabled || !template || !template.columns.length;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={off}
        onClick={() => template && downloadSampleXlsx(template)}
        data-testid="sample-xlsx"
      >
        <Download className="mr-1 h-4 w-4" /> Download sample (.xlsx)
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={off}
        onClick={() => template && downloadSampleCsv(template)}
        data-testid="sample-csv"
      >
        <Download className="mr-1 h-4 w-4" /> (.csv)
      </Button>
    </div>
  );
}
