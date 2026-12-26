// The Preview button: POST /render of the current draft, shown as it will be sent.
// 2.9: with `previewAs`, a "Preview as" row sets the sample person (first and last name,
// email, and each custom variable of the template), sent as `vars` (1.6). Update renders
// again; the values stay for the browser session (previewAs.ts).
import React, { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { RenderRequest } from "@/types/marketing";
import { EmailPreviewPanel, type PreviewDevice } from "./EmailPreviewPanel";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import type { CustomVariable } from "./mergeTags";
import { customValueOf, previewVarsOf, usePreviewAs, type PreviewAsValues } from "./previewAs";

type PreviewAsProps = {
  /** The template's custom variables (each defaults to its fallback). */
  customVariables: CustomVariable[];
  /** The email when none is typed. */
  adminEmail: string;
};

/** The form's values: the custom ones filled in for every variable of the template. */
function formOf(values: PreviewAsValues, adminEmail: string, customVariables: CustomVariable[]): PreviewAsValues {
  const custom: Record<string, string> = {};
  for (const v of customVariables) custom[v.name] = customValueOf(values, v);
  return { ...values, email: values.email || adminEmail, custom };
}

function PreviewAsRow({
  form,
  setForm,
  customVariables,
  onUpdate,
  busy,
}: {
  form: PreviewAsValues;
  setForm: (f: PreviewAsValues) => void;
  customVariables: CustomVariable[];
  onUpdate: () => void;
  busy: boolean;
}) {
  const field = (id: string, label: string, value: string, onChange: (v: string) => void, placeholder?: string) => (
    <div className="min-w-0 space-y-1" key={id}>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={500}
        className="h-8"
        data-testid={id}
      />
    </div>
  );
  return (
    <form
      className="space-y-2 rounded-md border bg-muted/30 p-3"
      data-testid="preview-as"
      onSubmit={(e) => {
        e.preventDefault();
        onUpdate();
      }}
    >
      <p className="text-sm font-medium">Preview as</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {field("preview-as-firstName", "First name", form.firstName, (v) => setForm({ ...form, firstName: v }))}
        {field("preview-as-lastName", "Last name", form.lastName, (v) => setForm({ ...form, lastName: v }))}
        {field("preview-as-email", "Email", form.email, (v) => setForm({ ...form, email: v }))}
        {customVariables.map((v) =>
          field(
            `preview-as-var-${v.name}`,
            v.name,
            form.custom[v.name] ?? "",
            (value) => setForm({ ...form, custom: { ...form.custom, [v.name]: value } }),
            v.fallback ? `Fallback: ${v.fallback}` : "No fallback"
          )
        )}
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" variant="outline" disabled={busy} data-testid="preview-as-update">
          <RefreshCw className="mr-1 h-3.5 w-3.5" /> Update
        </Button>
      </div>
    </form>
  );
}

export function EmailPreviewDialog({
  open,
  onOpenChange,
  request,
  title = "Preview",
  previewAs,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What to render; build it when the dialog opens and keep it while it is open. */
  request: RenderRequest | null;
  title?: string;
  previewAs?: PreviewAsProps;
}) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const render = useMutation({ mutationFn: (r: RenderRequest) => marketingAdminApi.render(r) });
  const { mutate, reset } = render;
  const [values, setValues] = usePreviewAs();
  const [form, setForm] = useState<PreviewAsValues>(values);

  // Rendered once per opening (and per request); the sample person is read as it is then.
  useEffect(() => {
    if (!open) {
      reset();
      return;
    }
    if (!request) return;
    if (!previewAs) {
      mutate(request);
      return;
    }
    setForm(formOf(values, previewAs.adminEmail, previewAs.customVariables));
    mutate({ ...request, vars: previewVarsOf(values, previewAs.adminEmail, previewAs.customVariables) });
    // The values at opening only: Update sends later ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, request, mutate, reset]);

  const update = () => {
    if (!request || !previewAs) return;
    const next: PreviewAsValues = {
      ...form,
      // The admin's own address is the default, not a choice to remember.
      email: form.email.trim() === previewAs.adminEmail ? "" : form.email.trim(),
      custom: { ...values.custom, ...form.custom },
    };
    setValues(next);
    mutate({ ...request, vars: previewVarsOf(next, previewAs.adminEmail, previewAs.customVariables) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[680px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>The server render: this is the email that is sent.</DialogDescription>
        </DialogHeader>
        {previewAs && (
          <PreviewAsRow
            form={form}
            setForm={setForm}
            customVariables={previewAs.customVariables}
            onUpdate={update}
            busy={render.isPending}
          />
        )}
        {render.isPending && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Rendering…
          </div>
        )}
        {render.isError && <MarketingErrorNotice error={marketingErrorOf(render.error)} />}
        {render.data && !render.isPending && (
          <EmailPreviewPanel
            result={render.data}
            device={device}
            onDeviceChange={setDevice}
            tagNote={previewAs ? "Merge tags show the Preview as values." : undefined}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
