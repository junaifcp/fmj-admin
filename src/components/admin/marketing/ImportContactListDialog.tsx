// Import a consented contact list (docs/email-marketing-ses 2.5, locked 5 and 23):
// 1. choose a CSV, which the server reads (POST /contact-lists/preview, nothing saved);
// 2. check what it found; 3. say where the people came from and how they agreed, tick
// the attestation and save (POST /contact-lists, which reads the file again). The
// browser never parses the CSV: the server's numbers are the only ones shown. The tiles
// and the consent fields are shared with the wizard's Upload a file panel (2.6).
import React, { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Check, FileUp, Loader2 } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { ContactListFields, ContactListPreview, MarketingContactList } from "@/types/marketing";
import { formatCount } from "./audience";
import { formatBytes } from "./marketingText";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { ContactListConsentFields } from "./ContactListConsentFields";
import { ContactListPreviewStats } from "./ContactListPreviewStats";
import {
  EMPTY_LIST_FIELDS,
  checkListFields,
  listSaveNotice,
  nameFromFile,
  serverListFieldErrors,
  type ListFieldErrors,
} from "./contactListForm";

type Step = "choose" | "check" | "consent";

const STEPS: { key: Step; label: string }[] = [
  { key: "choose", label: "Choose CSV" },
  { key: "check", label: "Check" },
  { key: "consent", label: "Consent" },
];

const CONTACT_LIST_MAX_BYTES = 5 * 1024 * 1024;

function Stepper({ step }: { step: Step }) {
  const at = STEPS.findIndex((s) => s.key === step);
  return (
    <ol className="flex items-center gap-2 text-xs sm:text-sm" aria-label="Import steps">
      {STEPS.map((s, i) => (
        <li key={s.key} className="flex items-center gap-2" aria-current={i === at ? "step" : undefined}>
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
              i < at && "border-primary bg-primary text-primary-foreground",
              i === at && "border-primary text-primary",
              i > at && "text-muted-foreground"
            )}
          >
            {i < at ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
          </span>
          <span className={cn(i === at ? "font-medium" : "text-muted-foreground")}>{s.label}</span>
          {i < STEPS.length - 1 && <span className="h-px w-4 bg-border sm:w-8" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

export function ImportContactListDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (list: MarketingContactList) => void;
}) {
  const [step, setStep] = useState<Step>("choose");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ContactListPreview | null>(null);
  const [fields, setFields] = useState<ContactListFields>(EMPTY_LIST_FIELDS);
  const [attest, setAttest] = useState(false);
  const [errors, setErrors] = useState<ListFieldErrors>({});
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [nameTyped, setNameTyped] = useState(false);
  const check = useMutation({
    mutationFn: (f: File) => marketingAdminApi.previewContactList(f),
    onSuccess: (p, f) => {
      setPreview(p);
      // The name follows the file the server read, until the admin types one.
      if (!nameTyped) setFields((prev) => ({ ...prev, name: nameFromFile(f.name) }));
      setStep("check");
    },
  });
  const save = useMutation({
    mutationFn: () => marketingAdminApi.createContactList(file as File, fields),
    onSuccess: (list) => {
      toast.success(`Saved "${list.name}": ${formatCount(list.counts.valid)} addresses`);
      onSaved?.(list);
      close();
    },
    onError: (err) => setErrors(serverListFieldErrors(marketingErrorOf(err))),
  });

  const reset = () => {
    setStep("choose");
    setFile(null);
    setFileError(null);
    setPreview(null);
    setFields(EMPTY_LIST_FIELDS);
    setNameTyped(false);
    setAttest(false);
    setErrors({});
    check.reset();
    save.reset();
    if (inputRef.current) inputRef.current.value = "";
  };
  const close = () => {
    onOpenChange(false);
    // After the closing animation, so the dialog doesn't flash back to step 1.
    window.setTimeout(reset, 200);
  };

  const choose = (f: File | null | undefined) => {
    check.reset();
    setFileError(null);
    if (!f) return;
    setFile(f);
    // The size is the one thing checked here; the server reads everything else.
    if (f.size > CONTACT_LIST_MAX_BYTES) {
      setFileError(`${f.name} is ${formatBytes(f.size)}. A list file can be at most 5 MB: split it into smaller lists.`);
      return;
    }
    check.mutate(f);
  };

  const set = (key: keyof ContactListFields, value: string) => {
    if (key === "name") setNameTyped(true);
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = () => {
    const problems = checkListFields(fields, attest);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    save.mutate();
  };

  // Field problems show under their fields; anything else (BAD_CSV, TOO_MANY_ROWS…) above the buttons.
  const saveNotice = listSaveNotice(save.error ? marketingErrorOf(save.error) : null);
  const busy = check.isPending || save.isPending;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : !save.isPending && close())}>
      <DialogContent
        className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
        data-testid="import-dialog"
        // Past step 1 a stray click outside would lose the file and what was typed.
        onInteractOutside={(e) => step !== "choose" && e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Import a contact list</DialogTitle>
          <DialogDescription>Only people who asked to hear from FitMyJob. Bought, rented or scraped lists are never allowed.</DialogDescription>
        </DialogHeader>
        <Stepper step={step} />

        {step === "choose" && (
          <div className="space-y-4">
            <label
              htmlFor="contact-list-file"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                choose(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors",
                dragging ? "border-primary bg-primary/5" : "border-input hover:border-primary/60"
              )}
            >
              {check.isPending ? (
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
              ) : (
                <FileUp className="h-8 w-8 text-muted-foreground" aria-hidden />
              )}
              <span className="font-medium">{check.isPending ? `Reading ${file?.name ?? "the file"}…` : "Choose a CSV file, or drop it here"}</span>
              <span className="text-sm text-muted-foreground">At most 5 MB and 50,000 rows.</span>
            </label>
            <input
              ref={inputRef}
              id="contact-list-file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={check.isPending}
              onChange={(e) => choose(e.target.files?.[0])}
            />
            <div className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
              <p>
                The first row holds the column names: <code className="font-mono text-foreground">email</code> (required),{" "}
                <code className="font-mono text-foreground">firstName</code> and <code className="font-mono text-foreground">lastName</code>.
              </p>
              <p className="mt-1">From Excel or Google Sheets, save the sheet as "CSV UTF-8".</p>
            </div>
            {fileError && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{fileError}</AlertTitle>
              </Alert>
            )}
            {check.error && <MarketingErrorNotice error={marketingErrorOf(check.error)} />}
          </div>
        )}

        {step === "check" && preview && (
          <div className="space-y-4" data-testid="import-preview">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{file?.name}</span> · {formatCount(preview.total)} rows
            </p>
            <ContactListPreviewStats preview={preview} />
          </div>
        )}

        {step === "consent" && (
          <div className="space-y-4" data-testid="import-consent">
            <p className="text-sm text-muted-foreground">
              {formatCount(preview?.valid ?? 0)} addresses from <span className="font-medium text-foreground">{file?.name}</span>. This record stays with the list.
            </p>
            <ContactListConsentFields
              fields={fields}
              onFieldChange={set}
              attest={attest}
              onAttestChange={(v) => {
                setAttest(v);
                setErrors((prev) => ({ ...prev, attest: undefined }));
              }}
              errors={errors}
            />
            {saveNotice && <MarketingErrorNotice error={saveNotice} />}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {step === "choose" && (
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
          )}
          {step === "check" && (
            <>
              <Button variant="outline" onClick={() => reset()}>
                Choose another file
              </Button>
              <Button onClick={() => setStep("consent")} disabled={!preview?.valid} data-testid="import-next">
                Next
              </Button>
            </>
          )}
          {step === "consent" && (
            <>
              <Button variant="outline" onClick={() => setStep("check")} disabled={busy}>
                Back
              </Button>
              <Button onClick={submit} disabled={busy} data-testid="import-save">
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save list
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
