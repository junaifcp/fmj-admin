// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/CareerPath.tsx; only imports changed.
// Candidate full view 10.2: "CAREER PATH · 2017 – now". The bar (study grey, work
// navy, break hatched, looking yellow; widths by months), year ticks and legend;
// the one-line summary; then every entry newest first, with its tag, skills,
// "Team of 3", and "Verified · {proof}" or "Not verified" + Ask for proof. Breaks
// get "Ask about this break". Both asks are WhatsApp texts from the hirer's phone,
// hidden without a number.
import type { ElementType } from "react";
import {
  Award,
  Briefcase,
  GraduationCap,
  MessageCircle,
  PauseCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useHirerCompany } from "./useHirerCompany";
import type { FullTimelineEntry, PickFullView } from "@/types/jobPipelineFullView";
import {
  BAR_LABELS,
  TAG_LABELS,
  barSummary,
  durationShort,
  monthRange,
  verifiedLine,
} from "./labels";
import {
  askBreakMessage,
  askHref,
  askProofMessage,
  type AskContext,
} from "./messages";
import { SectionTitle } from "./parts";

type BarKind = PickFullView["timeline"]["bar"][number]["kind"];

const HATCH =
  "bg-[repeating-linear-gradient(135deg,hsl(var(--border))_0_4px,hsl(var(--card))_4px_8px)] shadow-[inset_0_0_0_1px_hsl(var(--border))]";

const BAR_CLASS: Record<BarKind, string> = {
  study: "bg-fullview-study",
  work: "bg-foreground",
  break: HATCH,
  looking: "bg-cta",
};

const TAG_CLASS: Record<NonNullable<FullTimelineEntry["tag"]>, string> = {
  current: "bg-fullview-successSoft text-fullview-success",
  promoted: "bg-fullview-yellowSoft text-fullview-yellowText",
  open_to_work: "bg-fullview-yellowSoft text-fullview-yellowText",
  first_job: "bg-muted text-muted-foreground",
  course: "bg-muted text-muted-foreground",
};

/** The round marker on the rail, per kind. */
const MARKER: Record<
  FullTimelineEntry["kind"],
  { icon: ElementType; className: string; iconClass: string }
> = {
  looking: {
    icon: Search,
    className: "border-2 border-cta bg-fullview-yellowSoft",
    iconClass: "text-foreground",
  },
  work: { icon: Briefcase, className: "bg-foreground", iconClass: "text-white" },
  course: {
    icon: Award,
    className: "border-[1.5px] border-foreground bg-card",
    iconClass: "text-foreground",
  },
  break: {
    icon: PauseCircle,
    className: "border-2 border-dashed border-fullview-lineStrong bg-card",
    iconClass: "text-muted-foreground",
  },
  study: {
    icon: GraduationCap,
    className: "border-[1.5px] border-border bg-muted",
    iconClass: "text-foreground",
  },
};

function Bar({ timeline }: { timeline: PickFullView["timeline"] }) {
  const bar = timeline.bar.filter((b) => b.months > 0);
  if (!bar.length) return null;
  const kinds = (Object.keys(BAR_LABELS) as BarKind[]).filter((k) =>
    bar.some((b) => b.kind === k),
  );
  return (
    <div className="rounded-2xl border border-border p-3.5">
      <div className="flex flex-col gap-2">
        <p className="sr-only">Career so far: {barSummary(bar)}.</p>
        <div className="flex gap-[3px]" aria-hidden="true">
          {bar.map((b, i) => (
            <span
              key={i}
              title={BAR_LABELS[b.kind]}
              className={cn("h-3.5 rounded", BAR_CLASS[b.kind])}
              style={{ flex: `${b.months} 0 0` }}
            />
          ))}
        </div>
        {timeline.yearTicks.length > 0 && (
          <div
            aria-hidden="true"
            className="flex justify-between text-[11px] leading-[14px] tabular-nums text-muted-foreground"
          >
            {timeline.yearTicks.map((y) => (
              <span key={y}>{y}</span>
            ))}
          </div>
        )}
        <ul
          aria-hidden="true"
          className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs leading-4 text-muted-foreground"
        >
          {kinds.map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5">
              <span className={cn("h-3 w-3 rounded-[3px]", BAR_CLASS[k])} />
              {BAR_LABELS[k]}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const askLink =
  "inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-foreground underline underline-offset-[3px]";

function Entry({
  e,
  last,
  view,
  ctx,
}: {
  e: FullTimelineEntry;
  last: boolean;
  view: PickFullView;
  ctx: AskContext;
}) {
  const marker = MARKER[e.kind];
  const Icon = marker.icon;
  const current = e.kind === "work" && e.tag === "current";
  const chips = [
    ...e.skills,
    ...(e.teamSize ? [`Team of ${e.teamSize}`] : []),
  ];
  const provable = e.kind === "work" || e.kind === "course" || e.kind === "study";
  const proofHref =
    provable && !e.verified ? askHref(view, askProofMessage(e, ctx)) : null;
  const breakHref =
    e.kind === "break" ? askHref(view, askBreakMessage(e, ctx)) : null;
  return (
    <li className="flex items-stretch gap-3">
      <div className="flex w-8 shrink-0 flex-col items-center" aria-hidden="true">
        <span
          className={cn(
            "box-border flex h-8 w-8 items-center justify-center rounded-full",
            marker.className,
            current && "ring-4 ring-fullview-successSoft",
          )}
        >
          <Icon className={cn("h-4 w-4", marker.iconClass)} strokeWidth={2} />
        </span>
        {!last && (
          <span
            className={cn(
              "my-1 min-h-3 w-0 flex-1 border-l-2",
              e.kind === "break"
                ? "border-dashed border-fullview-lineStrong"
                : "border-border",
            )}
          />
        )}
      </div>
      <div className={cn("min-w-0 flex-1 pt-1", last ? "pb-0" : "pb-[18px]")}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-[22px]">{e.title}</h3>
            {e.subtitle && (
              <p className="text-sm leading-5 text-muted-foreground">{e.subtitle}</p>
            )}
          </div>
          {e.tag && (
            <span
              className={cn(
                "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-4",
                TAG_CLASS[e.tag],
              )}
            >
              {TAG_LABELS[e.tag]}
            </span>
          )}
        </div>
        <p className="flex items-center gap-2 text-xs leading-4 tabular-nums text-muted-foreground">
          <span>{monthRange(e.start, e.end)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-foreground">
            {durationShort(e.months)}
          </span>
        </p>
        {chips.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <li
                key={c}
                className="rounded-md border border-border bg-card px-2 py-[3px] text-xs font-medium leading-4 text-foreground"
              >
                {c}
              </li>
            ))}
          </ul>
        )}
        {provable && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2">
            {e.verified ? (
              <span className="inline-flex items-center gap-[5px] rounded-md bg-fullview-successSoft px-2 py-1 text-xs font-semibold leading-4 text-fullview-success">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {verifiedLine(e.proofType)}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-[5px] rounded-md border border-dashed border-fullview-lineStrong bg-muted px-2 py-[3px] text-xs font-semibold leading-4 text-muted-foreground">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  Not verified
                </span>
                {proofHref && (
                  <a
                    href={proofHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(askLink, "text-xs")}
                  >
                    Ask for proof
                    <span className="sr-only"> of {e.title} on WhatsApp</span>
                  </a>
                )}
              </>
            )}
          </div>
        )}
        {breakHref && (
          <a
            href={breakHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(askLink, "mt-1")}
          >
            <MessageCircle className="h-[15px] w-[15px]" aria-hidden="true" />
            Ask about this break
            <span className="sr-only"> on WhatsApp</span>
          </a>
        )}
      </div>
    </li>
  );
}

export function CareerPath({ view }: { view: PickFullView }) {
  const company = useHirerCompany(view.job.id);
  const { timeline, summary } = view;
  if (!timeline.entries.length && !summary) return null;
  const ctx: AskContext = {
    firstName: view.firstName || view.name,
    company,
    jobTitle: view.job.title,
  };
  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle icon={TrendingUp} aside={timeline.span}>
        Career path
      </SectionTitle>
      <Bar timeline={timeline} />
      {summary && (
        <p className="flex items-start gap-2.5 rounded-xl bg-muted px-3 py-2.5 text-sm leading-5">
          <TrendingUp
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span>{summary}</span>
        </p>
      )}
      {timeline.entries.length > 0 && (
        <ol className="flex flex-col">
          {timeline.entries.map((e, i) => (
            <Entry
              key={`${e.kind}-${e.start}-${i}`}
              e={e}
              last={i === timeline.entries.length - 1}
              view={view}
              ctx={ctx}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
