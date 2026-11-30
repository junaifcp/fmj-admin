// src/components/admin/jobPipeline/BestToInvite.tsx
// Admin job pipeline 3.5: "Best to invite now" on the Matched tab. Up to 10 people the
// server ranked (match % plus recent activity, verified, intro video, complete profile,
// same city; adminJobInsightsRules on the backend), all invitable. One click invites
// them (the 3.4 dialog with its dry run) or ticks them in the list.
// 6.1: with bulk off, the two bulk buttons go and each row gets its own invite button.
import { useState, type ReactNode } from "react";
import { ChevronDown, MessageCircle, ShieldCheck, Sparkles, Video } from "lucide-react";
import type { AdminPickRow } from "@/types/jobPipeline";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MatchPill } from "./AdminPickCard";
import { activeLabel } from "./matchSliderRules";

export function BestToInvite({
  rows,
  defaultOpen,
  canInvite,
  bulk = true,
  onInvite,
  onSelect,
  onOpenProfile,
  renderInvite,
}: {
  rows: AdminPickRow[];
  defaultOpen: boolean;
  /** False while the job isn't live. */
  canInvite: boolean;
  onInvite: (ids: string[]) => void;
  onSelect: (ids: string[]) => void;
  onOpenProfile?: (row: AdminPickRow) => void;
  /** 6.1: false = no "Invite these N" / "Select in list". */
  bulk?: boolean;
  /** 6.1: the row's own invite button. */
  renderInvite?: (row: AdminPickRow) => ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [now] = useState(() => new Date());
  if (!rows.length) return null;
  const ids = rows.map((r) => r.candidateUserId);

  return (
    <section className="rounded-2xl border bg-card" aria-label="Best to invite now">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        <Sparkles className="h-4 w-4 text-cta" aria-hidden="true" />
        <span className="font-semibold">Best to invite now</span>
        <span className="text-sm text-muted-foreground">
          {rows.length} likely to answer: strong match, active lately
        </span>
        <ChevronDown className={cn("ml-auto h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-3 border-t px-4 pb-4 pt-3">
          <ul
            className={cn(
              "grid grid-cols-1 gap-2 sm:grid-cols-2",
              // A button per row (6.1) needs the room: at most three columns.
              renderInvite ? "xl:grid-cols-3" : "lg:grid-cols-3 2xl:grid-cols-5",
            )}
          >
            {rows.map((r) => (
              <li key={r.candidateUserId} className="flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {r.profileImageUrl ? <img src={r.profileImageUrl} alt="" className="h-full w-full object-cover" /> : r.initials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  {onOpenProfile ? (
                    <button
                      type="button"
                      className="truncate text-left text-sm font-semibold hover:underline"
                      onClick={() => onOpenProfile(r)}
                    >
                      {r.name}
                    </button>
                  ) : (
                    <span className="truncate text-sm font-semibold">{r.name}</span>
                  )}
                  <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                    <MatchPill percent={r.matchPercent} className="shrink-0 px-2 py-0.5 text-[11px]" />
                    <span className="truncate">{activeLabel(r.lastActiveAt, now) ?? r.city ?? ""}</span>
                    {r.verified && <ShieldCheck className="h-3 w-3 shrink-0 text-fullview-success" aria-label="Verified" />}
                    {r.introVideo && <Video className="h-3 w-3 shrink-0" aria-label="Has an intro video" />}
                  </span>
                </span>
                {renderInvite && <span className="shrink-0">{renderInvite(r)}</span>}
              </li>
            ))}
          </ul>
          {bulk && <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-cta text-cta-foreground hover:bg-cta-hover"
              disabled={!canInvite}
              onClick={() => onInvite(ids)}
            >
              <MessageCircle className="mr-1.5 h-4 w-4" />
              Invite these {rows.length}
            </Button>
            <Button size="sm" variant="outline" disabled={!canInvite} onClick={() => onSelect(ids)}>
              Select in list
            </Button>
          </div>}
        </div>
      )}
    </section>
  );
}
