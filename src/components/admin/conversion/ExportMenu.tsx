// src/components/admin/conversion/ExportMenu.tsx
// Admin Matching & conversion 3.4 (docs/admin-matching-conversion/phases/03.4-export-button.md):
// the Export menu above the table (locked 25–28). "This list" is the selected card's jobs
// under the applied filters, in the table's order, every page; "All three plans" is the same
// view with no plan. The counts are numbers the page already has, so opening the menu sends
// nothing. One export at a time, with Cancel; leaving the page cancels it.
// Toasts use sonner: it is the only toaster mounted in fmj-admin.
import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import { conversionAdminApi } from "@/api/conversionAdmin";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ExportScope } from "./conversionUrl";
import { type ExportItemView, downloadedText, exportFailureMessage, exportItemOf, preparingText } from "./conversionFormat";

/** One menu choice: its API query (exportApiQuery) and the count the page already has. */
export interface ExportChoice {
  query: Record<string, string>;
  /** null while unknown. */
  count: number | null;
  /** The count is on its way (the item waits for it). */
  loading: boolean;
}

export function ExportMenu({
  planLabel,
  min,
  list,
  all,
}: {
  planLabel: string;
  /** The committed threshold (?min=), the one the file uses. */
  min: number;
  list: ExportChoice;
  all: ExportChoice;
}) {
  const [running, setRunning] = useState<{ count: number | null } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  // Leaving the page cancels the download.
  useEffect(() => () => controller.current?.abort(), []);

  // Cancel goes away when the export ends; if it had focus, the menu button gets it back.
  useEffect(() => {
    if (!running && refocus.current) {
      refocus.current = false;
      trigger.current?.focus();
    }
  }, [running]);

  const start = async (scope: ExportScope) => {
    if (controller.current) return;
    const choice = scope === "list" ? list : all;
    const ctrl = new AbortController();
    controller.current = ctrl;
    setRunning({ count: choice.count });
    try {
      const { filename, rows } = await conversionAdminApi.exportXlsx(choice.query, { signal: ctrl.signal });
      toast.success(downloadedText(rows, choice.count), { description: filename });
    } catch (e) {
      // Cancel, or leaving the page: nothing to say.
      if (!ctrl.signal.aborted) toast.error(exportFailureMessage(e));
    } finally {
      controller.current = null;
      refocus.current = document.activeElement === cancelButton.current;
      setRunning(null);
    }
  };

  const item = (scope: ExportScope, view: ExportItemView, hint: string) => (
    <DropdownMenuItem
      disabled={view.disabled}
      onSelect={() => void start(scope)}
      className="flex-col items-start gap-0.5"
    >
      <span className="font-medium tabular-nums">{view.label}</span>
      <span className="text-xs text-muted-foreground">{view.note ?? hint}</span>
    </DropdownMenuItem>
  );

  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} variant="outline" size="sm" disabled={running !== null}>
            {running ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            <span className="tabular-nums">{running ? preparingText(running.count) : "Export"}</span>
            {!running && <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-72"
          onCloseAutoFocus={(e) => {
            // A choice started an export: the menu button is disabled, so focus goes to Cancel.
            if (controller.current) {
              e.preventDefault();
              cancelButton.current?.focus();
            }
          }}
        >
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Excel file · Matching at ≥{min}%
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {item("list", exportItemOf("This list", list.count, list.loading), `${planLabel} jobs, in the table's order`)}
          {item("all", exportItemOf("All three plans", all.count, all.loading), "Free post, HireAssist and SmartHire")}
        </DropdownMenuContent>
      </DropdownMenu>
      {running && (
        <Button ref={cancelButton} variant="link" size="sm" className="h-9 px-2" onClick={() => controller.current?.abort()}>
          Cancel
        </Button>
      )}
      <span className="sr-only" role="status">
        {running ? preparingText(running.count) : ""}
      </span>
    </div>
  );
}
