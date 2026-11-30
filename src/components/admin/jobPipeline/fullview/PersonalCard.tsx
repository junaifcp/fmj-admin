// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/PersonalCard.tsx; only imports changed.
// Candidate full view 10.2: "PERSONAL · Shared by candidate": age, gender and
// marital status when set (never the date of birth, locked), then "View social
// profiles · 2 of 3 added". Links are URL only, so each reads "Link only".
import { useId, useState } from "react";
import { ChevronDown, ExternalLink, User } from "lucide-react";
import type { PickFullView } from "@/types/jobPipelineFullView";
import { SOCIAL_LABELS, SOCIAL_ORDER } from "./labels";

function Socials({ social }: { social: PickFullView["social"] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const byNetwork = new Map(social.links.map((l) => [l.network, l.url]));
  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        onClick={() => setOpen(true)}
        className="flex h-11 w-full items-center justify-between px-1 text-foreground"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          View social profiles
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {social.added} of {social.total} added
          <ChevronDown className="h-[18px] w-[18px] text-foreground" aria-hidden="true" />
        </span>
      </button>
    );
  }
  return (
    <div id={id} className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-muted-foreground">
          Social profiles
        </h3>
        <button
          type="button"
          aria-expanded
          aria-controls={id}
          onClick={() => setOpen(false)}
          className="flex h-11 items-center px-1.5 text-[13px] font-semibold text-foreground underline underline-offset-[3px]"
        >
          Hide
        </button>
      </div>
      <ul className="flex gap-2">
        {SOCIAL_ORDER.map((network) => {
          const url = byNetwork.get(network);
          const name = SOCIAL_LABELS[network];
          return (
            <li key={network} className="flex-1">
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${name} profile (link only, not checked)`}
                  className="flex h-11 flex-col items-center justify-center gap-px rounded-xl border-[1.5px] border-border text-foreground hover:bg-muted"
                >
                  <span className="inline-flex items-center gap-1 text-sm font-semibold leading-[18px]">
                    {name}
                    <ExternalLink className="h-[13px] w-[13px]" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-medium leading-[14px] text-muted-foreground">
                    Link only
                  </span>
                </a>
              ) : (
                <span className="flex h-11 items-center justify-center rounded-xl border border-dashed border-fullview-lineStrong text-center text-[13px] font-medium leading-4 text-muted-foreground">
                  {name}
                  <br />
                  not added
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PersonalCard({
  personal,
  social,
  framed = true,
}: {
  personal: PickFullView["personal"];
  social: PickFullView["social"];
  /** The phone sheet frames it; the desktop page's card already does (false). */
  framed?: boolean;
}) {
  const fields = [
    { label: "Age", value: personal?.age != null ? String(personal.age) : null },
    { label: "Gender", value: personal?.gender ?? null },
    { label: "Marital status", value: personal?.maritalStatus ?? null },
  ].filter((f): f is { label: string; value: string } => !!f.value);
  if (!fields.length && !social.added) return null;
  return (
    <section
      className={
        framed
          ? "flex flex-col gap-3 rounded-2xl border border-border px-3.5 py-3"
          : "flex flex-col gap-3"
      }
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase leading-4 tracking-[0.06em] text-muted-foreground">
          <User className="h-[15px] w-[15px]" aria-hidden="true" />
          Personal
        </h2>
        <span className="text-[11px] leading-[14px] text-muted-foreground">
          Shared by candidate
        </span>
      </div>
      {fields.length > 0 && (
        <dl className="flex gap-3">
          {fields.map((f) => (
            <div key={f.label} className="flex min-w-0 flex-1 flex-col gap-0.5">
              <dt className="text-xs leading-4 text-muted-foreground">{f.label}</dt>
              <dd className="text-[15px] font-semibold leading-5">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {social.added > 0 && (
        <>
          {fields.length > 0 && <div className="h-px bg-border" />}
          <Socials social={social} />
        </>
      )}
    </section>
  );
}
