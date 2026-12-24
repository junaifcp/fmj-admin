// The Preview button: POST /render of the current draft, shown as it will be sent.
import React, { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { RenderRequest } from "@/types/marketing";
import { EmailPreviewPanel, type PreviewDevice } from "./EmailPreviewPanel";
import { MarketingErrorNotice } from "./MarketingErrorNotice";

export function EmailPreviewDialog({
  open,
  onOpenChange,
  request,
  title = "Preview",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What to render; build it when the dialog opens and keep it while it is open. */
  request: RenderRequest | null;
  title?: string;
}) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const render = useMutation({ mutationFn: (r: RenderRequest) => marketingAdminApi.render(r) });
  const { mutate, reset } = render;

  useEffect(() => {
    if (open && request) mutate(request);
    if (!open) reset();
  }, [open, request, mutate, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[680px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>The server render: this is the email that is sent.</DialogDescription>
        </DialogHeader>
        {render.isPending && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Rendering…
          </div>
        )}
        {render.isError && <MarketingErrorNotice error={marketingErrorOf(render.error)} />}
        {render.data && <EmailPreviewPanel result={render.data} device={device} onDeviceChange={setDevice} />}
      </DialogContent>
    </Dialog>
  );
}
