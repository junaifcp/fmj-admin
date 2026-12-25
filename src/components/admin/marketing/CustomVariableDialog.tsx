// "Custom variable…" (docs/email-marketing-ses 2.6, locked 47): a name and an optional
// fallback, checked with the backend's rules, then inserted as {{name}} or
// {{name|fallback}}. Opened from the subject/preheader picker and the editor's menu.
import React, { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CUSTOM_VARIABLE_HELP,
  FALLBACK_MAX,
  VARIABLE_NAME_MAX,
  customTagText,
  fallbackProblem,
  variableNameProblem,
} from "./mergeTags";

export function CustomVariableDialog({
  open,
  onOpenChange,
  existing,
  onInsert,
  forLink,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The custom variables already in the template. */
  existing: string[];
  onInsert: (tag: string) => void;
  /** In a link field: the value must be a whole web address. */
  forLink?: boolean;
}) {
  const ids = useId();
  const [name, setName] = useState("");
  const [fallback, setFallback] = useState("");
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setFallback("");
    setTried(false);
  }, [open]);

  const trimmed = name.trim();
  const nameError = variableNameProblem(trimmed, existing);
  const fallbackError = fallbackProblem(fallback);
  const showName = (tried || trimmed.length > 0) && nameError;
  const showFallback = (tried || fallback.length > 0) && fallbackError;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setTried(true);
    if (nameError || fallbackError) return;
    onInsert(customTagText(trimmed, fallback));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="custom-variable-dialog" onCloseAutoFocus={(e) => e.preventDefault()}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Custom variable</DialogTitle>
            <DialogDescription>{CUSTOM_VARIABLE_HELP}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-name`}>Name</Label>
            <Input
              id={`${ids}-name`}
              data-testid="custom-variable-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={VARIABLE_NAME_MAX + 10}
              placeholder={forLink ? "jobLink" : "companyName"}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              aria-invalid={!!showName || undefined}
              aria-describedby={`${ids}-name-note`}
            />
            <p id={`${ids}-name-note`} className={showName ? "text-sm text-destructive" : "text-xs text-muted-foreground"}>
              {showName || "A letter, then letters or digits: no spaces. It is also the column name in the file."}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-fallback`}>
              Fallback <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id={`${ids}-fallback`}
              data-testid="custom-variable-fallback"
              value={fallback}
              onChange={(e) => setFallback(e.target.value)}
              maxLength={FALLBACK_MAX + 20}
              placeholder={forLink ? "https://fitmyjob.com/jobs" : "our team"}
              autoComplete="off"
              aria-invalid={!!showFallback || undefined}
              aria-describedby={`${ids}-fallback-note`}
            />
            <p id={`${ids}-fallback-note`} className={showFallback ? "text-sm text-destructive" : "text-xs text-muted-foreground"}>
              {showFallback ||
                (forLink
                  ? "Each row's value must be a whole link starting with https://. Without one, the fallback link is used."
                  : "Shown when a row's cell is empty, or the file has no such column. Empty: nothing is shown.")}
            </p>
          </div>
          {trimmed && !nameError && !fallbackError && (
            <p className="text-sm text-muted-foreground">
              Inserts <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">{customTagText(trimmed, fallback)}</code>
            </p>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" data-testid="custom-variable-insert">
              Insert
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
