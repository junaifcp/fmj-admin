// A saved template as the server renders it (GET /templates/:id, then POST /render), in a
// sandboxed iframe laid out at 600 px and scaled down to fit (docs/email-marketing-ses
// 2.2, 2.3). Used by the templates list and the campaign wizard's template picker.
import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { marketingErrorOf } from "@/api/marketingAdmin";
import type { FooterKind } from "@/types/marketing";
import { EmailFrame } from "./EmailFrame";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { useTemplateRender } from "./useTemplateRender";

export function TemplatePreview({
  templateId,
  footerKind = "user",
  showInboxLine = true,
  frameClassName,
  maxHeight,
}: {
  templateId: string;
  footerKind?: FooterKind;
  showInboxLine?: boolean;
  /** Classes for the scrolling box around the frame (e.g. a max height). */
  frameClassName?: string;
  /** Cut the scaled email at this height (a thumbnail). */
  maxHeight?: number;
}) {
  const { template, render } = useTemplateRender(templateId, footerKind);
  const error = template.error ?? render.error;

  if (error) return <MarketingErrorNotice error={marketingErrorOf(error)} />;
  if (!render.data) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Rendering…
      </div>
    );
  }
  return (
    <div className="space-y-3" data-testid="template-preview">
      {showInboxLine && (
        <div className="rounded-md border bg-background px-3 py-2">
          <p className="truncate text-sm font-semibold" data-testid="template-preview-subject">
            {render.data.subject || "(no subject)"}
          </p>
          {render.data.preheader && <p className="truncate text-xs text-muted-foreground">{render.data.preheader}</p>}
        </div>
      )}
      <div className={cn("rounded-md border bg-slate-100 p-2", frameClassName)}>
        <EmailFrame html={render.data.html} width={600} fit maxHeight={maxHeight} title="Template preview" />
      </div>
    </div>
  );
}
