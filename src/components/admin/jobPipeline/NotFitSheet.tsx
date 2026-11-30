// Admin job pipeline 3.3: ported from employer-frontend/src/components/review/NotFitSheet.tsx; only imports changed.
// Employer job flow 5.2: why a candidate is not a fit. The one reason UI: the
// review page and Job details use it (it replaced
// 2.3's NotFitReasonDialog). Copy: docs/employer-job-flow/locked-decisions.md ("Sheets").
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  ResponsiveSheet,
  SheetDescription,
  SheetTitle,
} from "./ResponsiveSheet";
import {
  NOT_FIT_NOTE_MAX,
  NOT_FIT_REASONS,
  type NotFitInput,
  type NotFitReason,
} from "./hiringStatus";

/** The note counter shows from this many characters. */
const COUNTER_FROM = 250;

export function NotFitSheet({
  open,
  onOpenChange,
  firstName,
  initials,
  imageUrl,
  submitting = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Empty reads "this candidate". */
  firstName: string;
  initials?: string;
  imageUrl?: string | null;
  submitting?: boolean;
  onSubmit: (input: NotFitInput) => void;
}) {
  const phone = useIsMobile();
  const name = firstName.trim() || "this candidate";
  const Name = firstName.trim() || "This candidate";
  const [reasons, setReasons] = useState<NotFitReason[]>([]);
  const [note, setNote] = useState("");

  // Start empty each time it opens.
  useEffect(() => {
    if (open) {
      setReasons([]);
      setNote("");
    }
  }, [open]);

  const toggle = (code: NotFitReason) =>
    setReasons((rs) =>
      rs.includes(code) ? rs.filter((r) => r !== code) : [...rs, code],
    );

  const submit = () => {
    if (!reasons.length || submitting) return;
    const trimmed = note.trim();
    onSubmit({ reasons, ...(trimmed ? { note: trimmed } : {}) });
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={(o) => !submitting && onOpenChange(o)}
    >
      <div className={cn("flex items-center gap-3", !phone && "pr-10")}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className={cn(
              "shrink-0 rounded-full object-cover",
              phone ? "h-11 w-11" : "h-12 w-12",
            )}
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full bg-navy-light font-semibold text-primary-foreground",
              phone ? "h-11 w-11 text-sm" : "h-12 w-12 text-base",
            )}
          >
            {initials || "?"}
          </span>
        )}
        <div className="flex min-w-0 flex-col">
          <SheetTitle
            className={cn(
              "font-semibold",
              phone ? "text-xl leading-[26px]" : "text-[22px] leading-7",
            )}
          >
            Why is {name} not a fit?
          </SheetTitle>
          <SheetDescription
            className={cn(
              "text-muted-foreground",
              phone ? "text-[13px] leading-[18px]" : "text-sm",
            )}
          >
            Pick one or more. {Name} won't see this.
          </SheetDescription>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Reasons">
        {NOT_FIT_REASONS.map((r) => {
          const on = reasons.includes(r.code);
          return (
            <button
              key={r.code}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(r.code)}
              className={cn(
                "flex min-h-12 items-center justify-between gap-1.5 rounded-xl px-3.5 py-2.5 text-left text-[15px] text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on
                  ? "border-2 border-primary bg-primary/10 font-semibold"
                  : "border-[1.5px] border-input bg-card font-medium hover:bg-muted",
              )}
            >
              {r.label}
              {on && (
                <Check
                  className="h-[18px] w-[18px] shrink-0"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="not-fit-note" className="text-sm font-semibold">
          Add a note{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Textarea
          id="not-fit-note"
          rows={2}
          value={note}
          maxLength={NOT_FIT_NOTE_MAX}
          placeholder="e.g. Need 1+ year in a showroom"
          onChange={(e) => setNote(e.target.value)}
          className="min-h-0 resize-none rounded-xl border-[1.5px] text-base"
        />
        {note.length > COUNTER_FROM && (
          <p
            className="text-right text-xs text-muted-foreground"
            aria-live="polite"
          >
            {note.length}/{NOT_FIT_NOTE_MAX}
          </p>
        )}
      </div>

      <div className={cn("flex gap-2", !phone && "justify-end gap-2.5")}>
        <Button
          variant="outline"
          disabled={submitting}
          onClick={() => onOpenChange(false)}
          className={cn(
            "rounded-xl border-[1.5px] text-base",
            phone ? "h-[52px] flex-1" : "h-12 px-5",
          )}
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={!reasons.length || submitting}
          onClick={submit}
          className={cn(
            "rounded-xl text-base",
            phone ? "h-[52px] flex-[2]" : "h-12 px-5",
          )}
        >
          Mark as not fit
        </Button>
      </div>
    </ResponsiveSheet>
  );
}

export default NotFitSheet;
