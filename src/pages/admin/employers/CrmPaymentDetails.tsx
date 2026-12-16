// src/pages/admin/employers/CrmPaymentDetails.tsx
// Recruiter CRM locked 82 (owner 2026-12-15): Employers → CRM Payment Details.
// FitMyJob's bank account, UPI ID and QR code. They go on every recruiter invoice
// (the PDF and the message the recruiter shares), so employers pay FitMyJob directly;
// the recruiter then marks the invoice paid. Recruiters can't create an invoice until a
// full bank account or a UPI ID is saved. The QR saves as soon as it is picked. The
// form rules mirror the backend (paymentDetailsForm.ts). Toasts use sonner.
import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ImageUp, Loader2, QrCode, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { crmAdminApi } from "@/api/crmAdmin";
import type { CrmPaymentDetails as PaymentDetails } from "@/types/employerAdmin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import {
  QR_TYPES,
  checkPayToForm,
  checkQrFile,
  payToBody,
  payToDirty,
  payToReady,
  serverField,
  toPayToForm,
  type PayToField,
  type PayToForm,
} from "@/components/admin/employers/paymentDetailsForm";

const DETAILS_KEY = ["admin", "crm", "payment-details"] as const;
const QR_KEY = ["admin", "crm", "payment-details", "qr"] as const;

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Try again.");

const FIELDS: Record<PayToField, { label: string; placeholder: string; hint?: string; inputMode?: "numeric" }> = {
  accountName: { label: "Account name", placeholder: "e.g. FitMyJob Private Limited" },
  bankName: { label: "Bank", placeholder: "e.g. HDFC Bank" },
  accountNumber: { label: "Account number", placeholder: "6 to 20 digits", inputMode: "numeric" },
  ifsc: { label: "IFSC", placeholder: "e.g. HDFC0001234" },
  upiId: { label: "UPI ID", placeholder: "e.g. fitmyjob@okaxis", hint: "Employers can pay this from any UPI app." },
};

const Field: React.FC<{
  name: PayToField;
  value: string;
  error?: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}> = ({ name, value, error, disabled, onChange }) => {
  const f = FIELDS[name];
  const id = `pay-to-${name}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{f.label}</Label>
      <Input
        id={id}
        value={value}
        placeholder={f.placeholder}
        inputMode={f.inputMode}
        autoComplete="off"
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : f.hint ? `${id}-hint` : undefined}
        className={error ? "border-destructive" : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        f.hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {f.hint}
          </p>
        )
      )}
    </div>
  );
};

/** The saved QR image (private, so it comes as a blob with the admin's token). */
function useQrPreview(hasQr: boolean, version: string | null) {
  const q = useQuery({
    queryKey: [...QR_KEY, version],
    queryFn: () => crmAdminApi.paymentQr(),
    enabled: hasQr,
    staleTime: Infinity,
    retry: 1,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!hasQr || !q.data) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(q.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [hasQr, q.data]);
  return { url, loading: hasQr && q.isLoading, failed: hasQr && q.isError };
}

const QrCard: React.FC<{ details: PaymentDetails; onSaved: (d: PaymentDetails) => void }> = ({ details, onSaved }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const preview = useQrPreview(details.hasQr, details.updatedAt);

  const upload = useMutation({
    mutationFn: (file: File) => crmAdminApi.uploadPaymentQr(file),
    onSuccess: (d) => {
      onSaved(d);
      setFileError(null);
      toast.success(details.hasQr ? "QR code replaced" : "QR code saved", {
        description: "New invoices show it from now on.",
      });
    },
    onError: (e) => setFileError(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: () => crmAdminApi.removePaymentQr(),
    onSuccess: (d) => {
      onSaved(d);
      setConfirmRemove(false);
      toast.success("QR code removed");
    },
    onError: (e) => {
      setConfirmRemove(false);
      toast.error("Could not remove the QR code", { description: errorText(e) });
    },
  });
  const busy = upload.isPending || remove.isPending;

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const problem = checkQrFile(file);
    if (problem) {
      setFileError(problem);
      return;
    }
    upload.mutate(file);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5" />
          UPI QR code
        </CardTitle>
        <CardDescription>
          Optional. Recruiters share it with the invoice and it is printed on the PDF. It saves as soon as you pick it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
          {preview.url ? (
            <img src={preview.url} alt="FitMyJob UPI QR code" className="h-full w-full object-contain" />
          ) : preview.loading || upload.isPending ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
          ) : (
            <span className="px-4 text-center text-sm text-muted-foreground">
              {preview.failed ? "Could not load the QR code." : "No QR code yet"}
            </span>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={QR_TYPES.join(",")}
          className="hidden"
          onChange={onPick}
          aria-label="QR code image"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
            {upload.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImageUp className="mr-2 h-4 w-4" />}
            {details.hasQr ? "Replace QR code" : "Upload QR code"}
          </Button>
          {details.hasQr && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={busy}
              onClick={() => setConfirmRemove(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remove
            </Button>
          )}
        </div>
        {fileError ? (
          <p className="text-sm text-destructive">{fileError}</p>
        ) : (
          <p className="text-xs text-muted-foreground">JPEG, PNG or WebP up to 2 MB.</p>
        )}
      </CardContent>

      <AlertDialog open={confirmRemove} onOpenChange={(o) => !remove.isPending && setConfirmRemove(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the QR code?</AlertDialogTitle>
            <AlertDialogDescription>
              New invoices go out with the bank and UPI details only. You can upload a QR code again any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                remove.mutate();
              }}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

const CrmPaymentDetails: React.FC = () => {
  const queryClient = useQueryClient();
  const details = useQuery({ queryKey: DETAILS_KEY, queryFn: () => crmAdminApi.paymentDetails() });
  const [form, setForm] = useState<PayToForm | null>(null);
  const [errors, setErrors] = useState<Partial<Record<PayToField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // The form starts from the saved values once they load.
  useEffect(() => {
    if (details.data && form === null) setForm(toPayToForm(details.data));
  }, [details.data, form]);

  const setSaved = (d: PaymentDetails) => queryClient.setQueryData(DETAILS_KEY, d);

  const save = useMutation({
    mutationFn: (body: Record<string, string | null>) => crmAdminApi.savePaymentDetails(body),
    onSuccess: (d) => {
      setSaved(d);
      setForm(toPayToForm(d));
      setErrors({});
      setFormError(null);
      toast.success("Payment details saved", {
        description: d.ready ? "Recruiters can create invoices." : "Add a bank account or a UPI ID so recruiters can invoice.",
      });
    },
    onError: (e) => {
      const field = serverField(e);
      if (field) setErrors({ [field]: errorText(e) });
      else setFormError(errorText(e));
    },
  });

  if (details.isLoading || (details.data && !form)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (details.isError || !details.data || !form) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-3">
          Could not load the payment details. {errorText(details.error)}
          <Button size="sm" variant="outline" onClick={() => details.refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const saved = details.data;
  const dirty = payToDirty(form, saved);
  const willBeReady = payToReady(form);

  const onChange = (name: PayToField) => (v: string) => {
    setForm((f) => (f ? { ...f, [name]: v } : f));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
    setFormError(null);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = checkPayToForm(form);
    if (problem) {
      setErrors({ [problem.field]: problem.message });
      document.getElementById(`pay-to-${problem.field}`)?.focus();
      return;
    }
    save.mutate(payToBody(form));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">CRM Payment Details</h1>
        <p className="text-muted-foreground mt-1 max-w-3xl">
          FitMyJob's bank account and UPI ID. They go on every recruiter invoice, so employers pay FitMyJob directly.
          The recruiter then marks the invoice paid, and the payment shows in Paid Services.
        </p>
      </div>

      {saved.ready ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <CheckCircle2 className="h-4 w-4 !text-emerald-700" />
          <AlertTitle>Recruiters can create invoices</AlertTitle>
          <AlertDescription>
            {saved.updatedAt ? `Last changed ${fmtDateTime(saved.updatedAt)}. ` : ""}
            Changes show on invoices created or downloaded after you save.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
          <TriangleAlert className="h-4 w-4 !text-amber-700" />
          <AlertTitle>Recruiters can't create invoices yet</AlertTitle>
          <AlertDescription>Add a full bank account or a UPI ID, then save.</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={onSubmit} noValidate>
          <Card>
            <CardHeader>
              <CardTitle>Pay to</CardTitle>
              <CardDescription>
                A bank account (all four fields), a UPI ID, or both. Clear a field and save to take it off invoices.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(["accountName", "bankName", "accountNumber", "ifsc"] as const).map((k) => (
                <Field
                  key={k}
                  name={k}
                  value={form[k]}
                  error={errors[k]}
                  disabled={save.isPending}
                  onChange={onChange(k)}
                />
              ))}
              <div className="border-t pt-4">
                <Field
                  name="upiId"
                  value={form.upiId}
                  error={errors.upiId}
                  disabled={save.isPending}
                  onChange={onChange("upiId")}
                />
              </div>
              {formError && <p className="text-sm text-destructive">{formError}</p>}
              {dirty && !willBeReady && (
                <p className="text-sm text-amber-700">
                  After this save recruiters can't create invoices: there is no full bank account or UPI ID.
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" disabled={!dirty || save.isPending}>
                  {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
                {dirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={save.isPending}
                    onClick={() => {
                      setForm(toPayToForm(saved));
                      setErrors({});
                      setFormError(null);
                    }}
                  >
                    Undo changes
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </form>

        <div>
          <QrCard details={saved} onSaved={setSaved} />
        </div>
      </div>
    </div>
  );
};

export default CrmPaymentDetails;
