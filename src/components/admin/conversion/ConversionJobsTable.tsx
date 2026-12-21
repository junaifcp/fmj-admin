// src/components/admin/conversion/ConversionJobsTable.tsx
// Admin Matching & conversion 3.3 (docs/admin-matching-conversion/phases/03.3-jobs-table-and-pagination.md):
// one plan's jobs, in the columns of locked 14. The rows are memoised and read nothing from
// the slider: the live value reaches only the Matching cells (LiveMinContext), so a drag
// over 100 rows re-renders 100 small cells and no row.
// Width: next to the 20rem filter column the table has ~790 px at 1440. Company location
// is its own column from 2xl (1536 px) and sits under the company name below that, so the
// table fits at 1440 (README "Deviations (3.3)"). When it still doesn't fit (1280, phones)
// it scrolls sideways with the title column held on the left.
import React from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ModerationBadge } from "@/components/admin/recruiters/JobModeration";
import { fmtDate } from "@/components/admin/recruiters/recruiterFormat";
import { cn } from "@/lib/utils";
import { PATHS, jobDetailPath } from "@/routes/paths";
import type { ConversionJobRow, ConversionJobSort } from "@/types/conversion";
import { STATUS_LABELS } from "./conversionUrl";
import { companyLocationOf, countText } from "./conversionFormat";
import { LiveMinContext } from "./liveMinContext";
import { MatchingCell } from "./MatchingCell";
import { PlanChip } from "./PlanChip";

const SKELETON_ROWS = 8;
const COLUMNS = 9;

/** Tighter than ui/table's 1rem, for nine columns. */
const CELL = "px-2.5";
/** A long word (a city, an email-like name) breaks instead of widening its column. */
const BREAK = "[overflow-wrap:anywhere]";
/** The title column stays on the left while the table scrolls sideways. */
const STICKY = "sticky left-0 z-10 bg-card shadow-[1px_0_0_hsl(var(--border))]";
/** Locked 14's own Company location column, from 2xl. */
const WIDE = "hidden 2xl:table-cell";

const companyJobsPath = (companyId: string) =>
  `${PATHS.ADMIN.HIRING.JOBS}?tab=all&companyId=${encodeURIComponent(companyId)}`;

const JobRow = React.memo(function JobRow({ row }: { row: ConversionJobRow }) {
  const location = companyLocationOf(row);
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell className={cn("min-w-[8.5rem] max-w-[16rem] align-top", CELL, STICKY)}>
        <Link
          to={jobDetailPath(row.jobId)}
          title={row.title}
          className={cn("line-clamp-2 font-medium hover:underline", BREAK)}
        >
          {row.title || "Untitled job"}
        </Link>
        {(row.jobCity || row.removed) && (
          <div className={cn("mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground", BREAK)}>
            {row.jobCity && <span>{row.jobCity}</span>}
            {row.removed && <ModerationBadge status="removed" />}
          </div>
        )}
      </TableCell>
      <TableCell className={cn("min-w-[6rem] align-top text-sm", CELL, BREAK)}>
        {row.company ? (
          <Link to={companyJobsPath(row.company.id)} className="hover:underline">
            {row.company.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        <div className="mt-1 text-xs text-muted-foreground 2xl:hidden">{location}</div>
      </TableCell>
      <TableCell className={cn("align-top text-sm text-muted-foreground", CELL, BREAK, WIDE)}>{location}</TableCell>
      <TableCell className={cn("align-top text-sm", CELL)}>
        <PlanChip row={row} />
      </TableCell>
      <TableCell className={cn("align-top text-sm", CELL)}>{STATUS_LABELS[row.status]}</TableCell>
      <TableCell className={cn("whitespace-nowrap align-top text-sm text-muted-foreground", CELL)}>
        {fmtDate(row.postedAt)}
      </TableCell>
      <TableCell className={cn("align-top text-right text-sm", CELL)}>
        <MatchingCell jobId={row.jobId} match={row.match} />
      </TableCell>
      <TableCell className={cn("align-top text-right text-sm tabular-nums", CELL)}>
        {row.applied > 0 ? (
          <Link
            to={jobDetailPath(row.jobId, "applied")}
            className="font-medium text-primary hover:underline"
            aria-label={`${countText(row.applied)} applied`}
          >
            {countText(row.applied)}
          </Link>
        ) : (
          <span className="text-muted-foreground">0</span>
        )}
      </TableCell>
      <TableCell className={cn("min-w-[5rem] align-top text-sm", CELL, BREAK)}>
        {row.recruiter?.name || <span className="text-muted-foreground">—</span>}
      </TableCell>
    </TableRow>
  );
});
JobRow.displayName = "ConversionJobRow";

function SortHead({
  label,
  sub,
  sortKey,
  sort,
  onSort,
  className,
  children,
}: {
  label: string;
  /** A second line under the label (the Matching threshold). */
  sub?: string;
  sortKey: ConversionJobSort;
  sort: ConversionJobSort;
  onSort: (sort: ConversionJobSort) => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const active = sort === sortKey;
  const Icon = active ? ArrowDown : ArrowUpDown;
  return (
    <TableHead aria-sort={active ? "descending" : "none"} className={cn("whitespace-nowrap", CELL, className)}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active && "text-foreground",
        )}
      >
        <span className={cn(sub && "flex flex-col items-end leading-tight")}>
          {label}
          {sub && <span>{sub}</span>}
        </span>
        <Icon className={cn("h-3.5 w-3.5 shrink-0", !active && "opacity-50")} aria-hidden="true" />
      </button>
      {children}
    </TableHead>
  );
}

export function ConversionJobsTable({
  rows,
  liveMin,
  committedMin,
  sort,
  onSort,
  loading,
  refreshing,
  caption,
}: {
  /** null before the first page arrives (skeleton rows). */
  rows: ConversionJobRow[] | null;
  /** The slider's value while it moves; the Matching cells and header follow it. */
  liveMin: number;
  /** ?min=: what the server sorted on. */
  committedMin: number;
  sort: ConversionJobSort;
  onSort: (sort: ConversionJobSort) => void;
  loading: boolean;
  /** A new page is on its way: the old rows stay, dimmed. */
  refreshing: boolean;
  caption: string;
}) {
  const resortHint = sort === "matches" && liveMin !== committedMin;
  return (
    <LiveMinContext.Provider value={liveMin}>
      <div className="h-0.5 overflow-hidden" aria-hidden="true">
        {refreshing && <div className="h-full w-full animate-pulse bg-primary" />}
      </div>
      <Table aria-busy={loading || refreshing}>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn("whitespace-nowrap", CELL, STICKY)}>Job title</TableHead>
            <TableHead className={CELL}>
              Company
              <span className="sr-only 2xl:hidden"> and location</span>
            </TableHead>
            <TableHead className={cn("whitespace-nowrap", CELL, WIDE)}>Company location</TableHead>
            <TableHead className={CELL}>Plan</TableHead>
            <TableHead className={CELL}>Status</TableHead>
            <SortHead label="Posted" sortKey="posted" sort={sort} onSort={onSort} />
            <SortHead label="Matching" sub={`≥${liveMin}%`} sortKey="matches" sort={sort} onSort={onSort} className="text-right">
              {resortHint && (
                <span className="block text-[11px] font-normal text-muted-foreground" role="status">
                  release to re-sort
                </span>
              )}
            </SortHead>
            <SortHead label="Applied" sortKey="applied" sort={sort} onSort={onSort} className="text-right" />
            <TableHead className={CELL}>Recruiter</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn("transition-opacity", refreshing && "opacity-60")}>
          {loading || !rows
            ? Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {Array.from({ length: COLUMNS }, (_, c) => (
                    <TableCell key={c} className={cn(CELL, c === 0 && STICKY, c === 2 && WIDE)}>
                      <Skeleton className={cn("h-4", c === 0 ? "w-40" : "w-16")} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : rows.map((row) => <JobRow key={row.jobId} row={row} />)}
        </TableBody>
      </Table>
    </LiveMinContext.Provider>
  );
}
