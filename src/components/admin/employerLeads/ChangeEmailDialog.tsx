// Employer lead conversion 4.3 (locked 46): change the sign-in email of an account that was
// made from a lead and that nobody has signed in to.
// Ad form confirm 5.1 (docs/ad-form-confirm locked 34): nothing is emailed; the recruiter
// shares the confirm link. A backend from before that still sends the welcome email again,
// and the dialog then reads as it did.
import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdLeadConfirm } from "@/types/employerAdLeads";
import { changeEmailError, changeEmailHelp, changeEmailToast, emailProblem, leadApiError } from "./leadActions";

const ChangeEmailDialog: React.FC<{
  open: boolean;
  leadId: string;
  /** The lead's email now: the account's sign-in email. */
  currentEmail: string | null;
  /** The lead's `confirm`: undefined from an older backend. */
  confirm: AdLeadConfirm | null | undefined;
  /** Older backend only: the last welcome email could not be sent; the same address again sends it. */
  welcomeFailed: boolean;
  onClose: () => void;
}> = ({ open, leadId, currentEmail, confirm, welcomeFailed, onClose }) => {
  const queryClient = useQueryClient();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!open) return;
    // After a failed welcome email the usual wish is to send it again as it is.
    setEmail(welcomeFailed ? (currentEmail ?? "") : "");
    setError(null);
  }, [open, welcomeFailed, currentEmail]);

  const change = useMutation({
    mutationFn: (address: string) => employerAdLeadsApi.changeLeadEmail(leadId, address),
    onSuccess: (r) => {
      const t = changeEmailToast(r);
      toast[t.kind](t.title, { description: t.description });
      void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });
      onClose();
    },
    onError: (e) => {
      const err = leadApiError(e);
      setError(changeEmailError(err));
      // Signed in meanwhile: the reloaded lead no longer offers the link.
      if (err.code === "ALREADY_SIGNED_IN") void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = emailProblem(email);
    setError(problem);
    if (!problem) change.mutate(email.trim());
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>Change sign-in email</DialogTitle>
            <DialogDescription>{changeEmailHelp(confirm)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-sm">
              <span className="text-muted-foreground">Current email: </span>
              <span className="break-all font-medium">{currentEmail || "—"}</span>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-new-email">New email</Label>
              <Input
                id="lead-new-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoFocus
                value={email}
                disabled={change.isPending}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="name@company.com"
              />
              {error && (
                <p className="text-xs text-red-700" role="alert">
                  {error}
                </p>
              )}
              {welcomeFailed && !error && (
                <p className="text-xs text-muted-foreground">
                  The welcome email could not be sent last time. Keep the address to send it again.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={change.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={change.isPending}>
              {change.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Change email
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ChangeEmailDialog;
