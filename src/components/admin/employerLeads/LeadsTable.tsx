// Meta employer leads 2.1: the leads table. A row opens the drawer; the menu has View,
// Release to desk (taken and open only) and Remove (until an account exists).
// Employer lead conversion 4.1: once the rows carry `conversion`, the Status cell shows the
// conversion state, and Job title, Place and (on Needs review) Reason columns appear. The
// salary then sits under the job title. On Needs review no lead has an account yet, so the
// recruiter sits under the status and the Recruiter · account column makes room for Reason.
// Rows from an older backend keep the old columns.
// 4.2: on the Ready tab each row has a checkbox (and the header one picks the page), for
// Convert selected.
import React from "react";
import { Link } from "react-router-dom";
import { Eye, MessageCircle, MoreHorizontal, Phone, Trash2, Undo2 } from "lucide-react";
import type { AdLeadItem } from "@/types/employerAdLeads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { waDigits } from "@/components/admin/recruiters/leadFormat";
import {
  AD_TONE_CLASSES,
  errorLabel,
  genderLabel,
  hasConversion,
  leadJobTitle,
  leadPills,
  platformLabel,
  reasonLabel,
  roleCityLine,
  salaryRange,
} from "./employerLeadsFormat";
import { canRelease, canRemove, companyHref } from "./leadActions";

/** Stops a click inside the row (links, buttons, menu) from opening the drawer. */
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** "8 Dec" over "6:38 pm" (IST, the team's time). */
function whenParts(iso: string | null): { day: string; time: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const tz = "Asia/Kolkata";
  return {
    day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: tz }),
    time: d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz }),
  };
}

const dash = <span className="text-muted-foreground">—</span>;

/** True when the two names read the same (case and spaces aside). */
const sameName = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

const LeadRow: React.FC<{
  lead: AdLeadItem;
  /** Job title and Place columns; the salary moves under the job title. */
  conversion: boolean;
  showReason: boolean;
  /** 4.2 (Ready): undefined when rows are not picked on this tab. */
  selected?: boolean;
  onSelect?: (on: boolean) => void;
  onOpen: () => void;
  onRelease: () => void;
  onRemove: () => void;
  onCampaign: (name: string) => void;
}> = ({ lead, conversion, showReason, selected, onSelect, onOpen, onRelease, onRemove, onCampaign }) => {
  const { main: pill, sub } = leadPills(lead);
  const conv = lead.conversion ?? null;
  const salary = salaryRange(lead.form.salaryMin, lead.form.salaryMax);
  const salaryText = salary || lead.form.salaryText || null;
  const wa = waDigits(lead.contact.phone);
  const name = lead.contact.fullName || "No name";
  const when = whenParts(lead.submittedAt);
  const companyName = lead.form.companyName || lead.company?.name || "Company not given";
  // The company the lead became, or was added to (4.1 step 4).
  const linkedCompanyId = lead.company?.id ?? null;
  const jobTitle = leadJobTitle(lead);
  const others = conv?.title?.others ?? [];
  const reasons = conv?.reasons ?? [];
  return (
    <TableRow className="cursor-pointer" onClick={onOpen} data-state={selected ? "selected" : undefined}>
      {onSelect && (
        <TableCell className="w-8" onClick={stop}>
          <Checkbox
            checked={!!selected}
            onCheckedChange={(v) => onSelect(v === true)}
            aria-label={`Select ${lead.form.companyName || "this lead"}`}
          />
        </TableCell>
      )}
      <TableCell className="whitespace-nowrap text-sm">
        {when ? (
          <>
            <div>{when.day}</div>
            <div className="text-xs text-muted-foreground">{when.time}</div>
          </>
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell className={conversion ? "min-w-[150px] max-w-[240px]" : "min-w-[180px] max-w-[260px]"}>
        {linkedCompanyId ? (
          <div className="font-medium" onClick={stop}>
            <Link to={companyHref(linkedCompanyId)} className="text-primary hover:underline" title="Open the company">
              {companyName}
            </Link>
          </div>
        ) : (
          <div className="font-medium">{companyName}</div>
        )}
        {lead.company && !sameName(lead.company.name, lead.form.companyName) && lead.form.companyName && (
          <div className="text-xs text-muted-foreground">On FitMyJob as {lead.company.name}</div>
        )}
        <div className="text-xs text-muted-foreground">{roleCityLine(lead.form)}</div>
        {lead.existing?.companyName && lead.status === "on_desk" && (
          <div className="text-xs text-blue-700">Already on FitMyJob · {lead.existing.companyName}</div>
        )}
        <div className="text-xs text-muted-foreground" onClick={stop}>
          {platformLabel(lead.meta.platform)}
          {lead.meta.campaignName && (
            <>
              {" · "}
              <button
                type="button"
                className="text-left text-primary hover:underline"
                title="Show only this campaign"
                onClick={() => onCampaign(lead.meta.campaignName!)}
              >
                {lead.meta.campaignName}
              </button>
            </>
          )}
        </div>
      </TableCell>
      <TableCell className="min-w-[150px]" onClick={stop}>
        <div className="text-sm">{name}</div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">{lead.contact.phone}</span>
          <a
            href={`tel:${lead.contact.phone}`}
            className="rounded p-1 hover:bg-muted hover:text-foreground"
            title="Call"
            aria-label={`Call ${name}`}
          >
            <Phone className="h-3.5 w-3.5" />
          </a>
          {wa && (
            <a
              href={`https://wa.me/${wa}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded p-1 hover:bg-muted hover:text-foreground"
              title="WhatsApp"
              aria-label={`WhatsApp ${name}`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </TableCell>
      {!conversion && (
        <TableCell className="min-w-[110px] text-sm" title={lead.form.salaryText ?? undefined}>
          <div className="whitespace-nowrap">{salaryText || "—"}</div>
          <div className="text-xs text-muted-foreground">{genderLabel(lead.form.gender)}</div>
        </TableCell>
      )}
      <TableCell>
        <Badge className={`whitespace-nowrap ${AD_TONE_CLASSES[pill.tone]}`}>{pill.label}</Badge>
        {conv?.state === "failed" && pill.label === "Failed" && (
          <div className="mt-1 max-w-[180px] text-xs text-red-700">{errorLabel(conv.errorCode)}</div>
        )}
        {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
        {showReason && lead.takenBy && (
          <div className="mt-1 text-xs text-muted-foreground" onClick={stop}>
            Taken by{" "}
            <OwnerLink id={lead.takenBy.userId} role="recruiter">
              {lead.takenBy.name}
            </OwnerLink>
          </div>
        )}
        {conv?.holdFor && !lead.takenBy && (
          <div className="mt-1 text-xs text-muted-foreground">Held for {conv.holdFor.name}</div>
        )}
      </TableCell>
      {conversion && (
        <>
          <TableCell className="min-w-[110px] max-w-[200px] text-sm">
            <div>{jobTitle || dash}</div>
            {others.length > 0 && (
              <div className="text-xs text-muted-foreground" title={others.join(", ")}>
                Also asked for: {others.join(", ")}
              </div>
            )}
            {salaryText && (
              <div className="whitespace-nowrap text-xs text-muted-foreground" title={lead.form.salaryText ?? undefined}>
                {salaryText}
              </div>
            )}
            <div className="text-xs text-muted-foreground">{genderLabel(lead.form.gender)}</div>
          </TableCell>
          <TableCell className="min-w-[90px] max-w-[180px] text-sm">{conv?.place?.label || dash}</TableCell>
        </>
      )}
      {showReason ? (
        <TableCell className="min-w-[130px] max-w-[220px] text-sm">
          {reasons.length > 0 ? reasons.map((r) => <div key={r}>{reasonLabel(r)}</div>) : dash}
        </TableCell>
      ) : (
        <TableCell className="min-w-[120px] text-sm" onClick={stop}>
          {lead.takenBy ? (
            <OwnerLink id={lead.takenBy.userId} role="recruiter">
              {lead.takenBy.name}
            </OwnerLink>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
          {lead.companyId && (
            <div className="text-xs">
              <Link to={companyHref(lead.companyId)} className="text-primary hover:underline">
                Company
              </Link>
              <span className="text-muted-foreground">
                {" "}
                · {lead.jobsPosted === 1 ? "1 job" : `${lead.jobsPosted} jobs`}
              </span>
            </div>
          )}
        </TableCell>
      )}
      <TableCell className="text-right" onClick={stop}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Lead actions">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onOpen}>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            {(canRelease(lead) || canRemove(lead)) && <DropdownMenuSeparator />}
            {canRelease(lead) && (
              <DropdownMenuItem onSelect={onRelease}>
                <Undo2 className="mr-2 h-4 w-4" />
                Release to desk
              </DropdownMenuItem>
            )}
            {canRemove(lead) && (
              <DropdownMenuItem onSelect={onRemove} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Remove…
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

const LeadsTable: React.FC<{
  rows: AdLeadItem[];
  dimmed: boolean;
  emptyText: string;
  /** The page shows the conversion tabs (the backend has the conversion). */
  conversionTabs?: boolean;
  /** The Reason column: the Needs review tab. */
  showReason?: boolean;
  /** 4.2 (Ready): the picked lead ids; rows get a checkbox when this is given. */
  selected?: ReadonlySet<string>;
  onSelect?: (ids: string[], on: boolean) => void;
  onOpen: (lead: AdLeadItem) => void;
  onRelease: (lead: AdLeadItem) => void;
  onRemove: (lead: AdLeadItem) => void;
  onCampaign: (name: string) => void;
}> = ({
  rows,
  dimmed,
  emptyText,
  conversionTabs = false,
  showReason = false,
  selected,
  onSelect,
  onOpen,
  onRelease,
  onRemove,
  onCampaign,
}) => {
  // An empty tab keeps the new headings; rows from an older backend keep the old ones.
  const conversion = rows.length > 0 ? hasConversion(rows) : conversionTabs;
  const reason = conversion && showReason;
  const selectable = !!selected && !!onSelect;
  const columns = (conversion ? 8 : 7) + (selectable ? 1 : 0);
  const picked = selectable ? rows.filter((r) => selected.has(r.id)).length : 0;
  const allPicked = rows.length > 0 && picked === rows.length;
  // The new layout has one more column: a little less padding keeps it inside the card.
  const tableClass = [dimmed ? "opacity-60" : "", conversion ? "[&_td]:px-3 [&_th]:px-3 [&_td:last-child]:px-1 [&_th:last-child]:px-1" : ""].join(" ").trim();
  return (
    <div className="overflow-x-auto">
      <Table className={tableClass || undefined}>
        <TableHeader>
          <TableRow>
            {selectable && (
              <TableHead className="w-8">
                <Checkbox
                  checked={allPicked ? true : picked > 0 ? "indeterminate" : false}
                  onCheckedChange={(v) =>
                    onSelect(
                      rows.map((r) => r.id),
                      v === true,
                    )
                  }
                  disabled={rows.length === 0}
                  aria-label="Select every lead on this page"
                />
              </TableHead>
            )}
            <TableHead>Received</TableHead>
            <TableHead>Company · role · city · source</TableHead>
            <TableHead>Contact</TableHead>
            {!conversion && <TableHead>Salary</TableHead>}
            <TableHead>Status</TableHead>
            {conversion && (
              <>
                <TableHead>Job title</TableHead>
                <TableHead>Place</TableHead>
              </>
            )}
            {reason ? <TableHead>Reason</TableHead> : <TableHead>Recruiter · account</TableHead>}
            <TableHead className="text-right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns} className="py-8 text-center text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          )}
          {rows.map((lead) => (
            <LeadRow
              key={lead.id}
              lead={lead}
              conversion={conversion}
              showReason={reason}
              selected={selectable ? selected.has(lead.id) : undefined}
              onSelect={selectable ? (on) => onSelect([lead.id], on) : undefined}
              onOpen={() => onOpen(lead)}
              onRelease={() => onRelease(lead)}
              onRemove={() => onRemove(lead)}
              onCampaign={onCampaign}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default LeadsTable;
