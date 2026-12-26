// Email marketing (docs/email-marketing-ses 2.10): the Email check's button and panel.
// The template editor's Check button carries the count (problems red, tips grey) and opens
// the list: a popover, or a sheet from the bottom on a phone. Problems come first, then
// tips; Show selects the block (or focuses the subject or preheader). The campaign
// wizard's Review shows the same list without Show (EmailCheckSummary).
import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, ExternalLink, Lightbulb, ListChecks, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { checkSummary, issueCounts, type Issue, type IssueCounts } from "@/features/email-builder/emailCheck";

function IssueRow({ issue, onShow }: { issue: Issue; onShow?: (issue: Issue) => void }) {
  const problem = issue.level === "problem";
  const canShow = !!onShow && (!!issue.blockId || !!issue.field);
  return (
    <li
      className="flex items-start gap-2 px-3 py-2"
      data-testid="check-issue"
      data-level={issue.level}
      data-issue-id={issue.id}
    >
      {problem ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />
      ) : (
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
      )}
      <p className="min-w-0 flex-1 break-words text-sm leading-snug">{issue.message}</p>
      {canShow && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 px-2 text-xs"
          onClick={() => onShow(issue)}
          data-testid="check-show"
          aria-label={`Show: ${issue.message}`}
        >
          Show
        </Button>
      )}
    </li>
  );
}

/** Problems, then tips; "All clear" when there are none. */
export function EmailCheckList({
  issues,
  onShow,
  className,
}: {
  issues: Issue[];
  onShow?: (issue: Issue) => void;
  className?: string;
}) {
  if (!issues.length) {
    return (
      <p className={cn("flex items-center gap-2 px-3 py-3 text-sm text-emerald-700", className)} data-testid="check-clear">
        <CheckCircle2 className="h-4 w-4" aria-hidden /> All clear. Nothing found to fix.
      </p>
    );
  }
  const groups: [string, Issue[]][] = [
    ["Problems", issues.filter((i) => i.level === "problem")],
    ["Tips", issues.filter((i) => i.level === "tip")],
  ];
  return (
    <div className={className}>
      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title} aria-label={title} data-testid={`check-group-${title.toLowerCase()}`}>
            <h3 className="bg-muted/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {title} ({list.length})
            </h3>
            <ul className="divide-y">
              {list.map((issue) => (
                <IssueRow key={issue.id} issue={issue} onShow={onShow} />
              ))}
            </ul>
          </section>
        ) : null
      )}
    </div>
  );
}

function CountBadge({ counts }: { counts: IssueCounts }) {
  if (!counts.problems && !counts.tips) {
    return <CheckCircle2 className="ml-1 h-3.5 w-3.5 text-emerald-600" aria-hidden data-testid="check-count" data-level="clear" />;
  }
  const problems = counts.problems > 0;
  return (
    <span
      className={cn(
        "ml-1 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
        problems ? "bg-red-600 text-white" : "bg-slate-200 text-slate-700"
      )}
      data-testid="check-count"
      data-level={problems ? "problem" : "tip"}
      aria-hidden
    >
      {problems ? counts.problems : counts.tips}
    </span>
  );
}

const NOTE = "The check only reads: nothing is blocked. The server's render is what is sent.";

interface PanelProps {
  issues: Issue[];
  counts: IssueCounts;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The server part is running. */
  checking?: boolean;
  serverError?: string | null;
  /** Select the issue's block, or focus its field. Called after the panel has closed. */
  onShow: (issue: Issue) => void;
  disabled?: boolean;
}

export function EmailCheckPanel({ issues, counts, open, onOpenChange, checking, serverError, onShow, disabled }: PanelProps) {
  const phone = useIsMobile();
  // Show moves the focus to a block or field: closing must not send it back to Check.
  const showing = useRef(false);
  const show = (issue: Issue) => {
    showing.current = true;
    onOpenChange(false);
    window.requestAnimationFrame(() => {
      onShow(issue);
      showing.current = false;
    });
  };
  const keepFocus = (e: Event) => {
    if (showing.current) e.preventDefault();
  };
  const summary = checkSummary(counts);

  const body = (
    <>
      <div className="flex items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground" data-testid="check-status">
        {checking ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking links, jobs and size on the server…
          </>
        ) : serverError ? (
          <span className="text-amber-800">{serverError}</span>
        ) : (
          <span>{NOTE}</span>
        )}
      </div>
      <EmailCheckList issues={issues} onShow={show} />
    </>
  );

  const button = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      aria-label={`Check: ${summary}`}
      data-testid="check-button"
      onClick={phone ? () => onOpenChange(true) : undefined}
    >
      <ListChecks className="h-4 w-4 sm:mr-1" />
      <span className="hidden sm:inline">Check</span>
      <CountBadge counts={counts} />
    </Button>
  );

  if (phone) {
    return (
      <>
        {button}
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="bottom"
            className="flex max-h-[85vh] flex-col gap-0 p-0"
            onCloseAutoFocus={keepFocus}
            data-testid="check-panel"
            data-variant="sheet"
          >
            <SheetHeader className="border-b px-4 py-3 text-left">
              <SheetTitle>Email check</SheetTitle>
              <SheetDescription data-testid="check-summary">{summary}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(70vh,36rem)] w-[26rem] max-w-[calc(100vw-2rem)] flex-col p-0"
        onCloseAutoFocus={keepFocus}
        data-testid="check-panel"
        data-variant="popover"
      >
        <div className="border-b px-3 py-2">
          <p className="text-sm font-semibold">Email check</p>
          <p className="text-xs text-muted-foreground" data-testid="check-summary">
            {summary}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
      </PopoverContent>
    </Popover>
  );
}

/** The campaign wizard's Review: "Email check: 2 problems, 3 tips", the list, and the template. */
export function EmailCheckSummary({
  issues,
  checking,
  templatePath,
}: {
  issues: Issue[];
  checking?: boolean;
  /** The template's editor, opened in a new tab. */
  templatePath?: string;
}) {
  const counts = issueCounts(issues);
  return (
    <section className="rounded-lg border" aria-label="Email check" data-testid="review-check">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          Email check: <span data-testid="review-check-summary">{checkSummary(counts)}</span>
          {checking && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Checking" />}
        </p>
        {templatePath && (
          <Link
            to={templatePath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            data-testid="review-open-template"
          >
            Open the template <ExternalLink className="h-3 w-3" aria-hidden />
          </Link>
        )}
      </div>
      <EmailCheckList issues={issues} className="max-h-72 overflow-y-auto" />
    </section>
  );
}
