// Institute module 4.1: Suspend (reason 5–500, locked decision 26) and Reactivate
// (a plain confirm: the backend takes no reason and clears the old one).
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  REACTIVATE_BODY,
  REASON_MAX,
  SUSPEND_BODY,
  reactivateTitle,
  reasonProblem,
  suspendTitle,
} from "./institutesFormat";

export const SuspendInstituteDialog: React.FC<{
  open: boolean;
  name: string;
  onCancel: () => void;
  /** Rejects on a failed call so the dialog stays open with the reason kept. */
  onConfirm: (reason: string) => Promise<void>;
}> = ({ open, name, onCancel, onConfirm }) => {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  const problem = reasonProblem(reason);
  const submit = async () => {
    if (problem || saving) return;
    setSaving(true);
    try {
      await onConfirm(reason.trim());
    } catch {
      // The caller showed the error; keep the dialog and the reason.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{suspendTitle(name)}</DialogTitle>
          <DialogDescription>{SUSPEND_BODY}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="institute-suspend-reason">Reason</Label>
          <Textarea
            id="institute-suspend-reason"
            value={reason}
            maxLength={REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Recorded in the activity log"
            aria-describedby="institute-suspend-reason-help"
          />
          <p id="institute-suspend-reason-help" className="flex justify-between text-xs text-muted-foreground">
            <span>At least 5 characters.</span>
            <span>
              {reason.length} / {REASON_MAX}
            </span>
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={submit} disabled={saving || !!problem}>
            {saving ? "Suspending…" : "Suspend institute"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ReactivateInstituteDialog: React.FC<{
  open: boolean;
  name: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}> = ({ open, name, onCancel, onConfirm }) => {
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onConfirm();
    } catch {
      // The caller showed the error.
    } finally {
      setSaving(false);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && !saving && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{reactivateTitle(name)}</AlertDialogTitle>
          <AlertDialogDescription>{REACTIVATE_BODY}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
          {/* A plain button: AlertDialogAction would close before the call ends. */}
          <Button onClick={submit} disabled={saving}>
            {saving ? "Reactivating…" : "Reactivate"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
