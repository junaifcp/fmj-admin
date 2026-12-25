// The server render of an email (POST /render): the inbox line, a desktop (600 px) or
// phone (375 px) frame, the warnings and the size. The render is what is sent, footer
// included (docs/email-marketing-ses locked 26).
import React from "react";
import { AlertTriangle, Monitor, Smartphone } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { RenderResult } from "@/types/marketing";
import { EmailFrame } from "./EmailFrame";
import { DEVICE_WIDTH, formatBytes, type PreviewDevice } from "./marketingText";

export type { PreviewDevice };


export function DeviceToggle({
  value,
  onChange,
}: {
  value: PreviewDevice;
  onChange: (d: PreviewDevice) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={value}
      onValueChange={(v) => v && onChange(v as PreviewDevice)}
      aria-label="Preview width"
    >
      <ToggleGroupItem value="desktop" aria-label="Desktop, 600 px">
        <Monitor className="mr-1 h-4 w-4" /> Desktop
      </ToggleGroupItem>
      <ToggleGroupItem value="phone" aria-label="Phone, 375 px">
        <Smartphone className="mr-1 h-4 w-4" /> Phone
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export function EmailPreviewPanel({
  result,
  device,
  onDeviceChange,
  frameClassName,
  tagNote,
}: {
  result: RenderResult;
  device: PreviewDevice;
  onDeviceChange: (d: PreviewDevice) => void;
  frameClassName?: string;
  /** What the merge tags show: the admin's own name, unless a recipient is picked (2.6). */
  tagNote?: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* At least 14rem, so on a phone it takes its own line and the subject shows. */}
        <div className="min-w-[14rem] flex-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <p className="truncate font-semibold" data-testid="preview-subject">
            {result.subject || <span className="text-muted-foreground">(no subject)</span>}
          </p>
          <p className="truncate text-muted-foreground">{result.preheader || "No preheader"}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground" data-testid="preview-size">
            {formatBytes(result.sizeBytes)}
          </span>
          <DeviceToggle value={device} onChange={onDeviceChange} />
        </div>
      </div>
      {result.warnings.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="preview-warnings">
          <p className="mb-1 flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-4 w-4" /> {result.warnings.length === 1 ? "1 warning" : `${result.warnings.length} warnings`}
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      <div className={frameClassName ?? "rounded-md border bg-slate-100 p-2"} data-testid="preview-frame" data-width={DEVICE_WIDTH[device]}>
        <EmailFrame html={result.html} width={DEVICE_WIDTH[device]} title="Email as it will be sent" />
      </div>
      <p className="text-xs text-muted-foreground">
        {tagNote ?? "Merge tags show your own name."} The footer and its unsubscribe link are added by the server, as in the real send.
      </p>
    </div>
  );
}
