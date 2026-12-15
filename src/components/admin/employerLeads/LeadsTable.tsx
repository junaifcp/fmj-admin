// Meta employer leads 2.1: the leads table. A row opens the drawer; the menu has View,
// Release to desk (taken and open only) and Remove (until an account exists).
import React from "react";
import { Link } from "react-router-dom";
import { Eye, MessageCircle, MoreHorizontal, Phone, Trash2, Undo2 } from "lucide-react";
import type { AdLeadItem } from "@/types/employerAdLeads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { AD_TONE_CLASSES, genderLabel, leadStatusPill, platformLabel, roleCityLine, salaryRange } from "./employerLeadsFormat";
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

const LeadRow: React.FC<{
  lead: AdLeadItem;
  onOpen: () => void;
  onRelease: () => void;
  onRemove: () => void;
  onCampaign: (name: string) => void;
}> = ({ lead, onOpen, onRelease, onRemove, onCampaign }) => {
  const pill = leadStatusPill(lead);
  const salary = salaryRange(lead.form.salaryMin, lead.form.salaryMax);
  const wa = waDigits(lead.contact.phone);
  const name = lead.contact.fullName || "No name";
  const when = whenParts(lead.submittedAt);
  return (
    <TableRow className="cursor-pointer" onClick={onOpen}>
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
      <TableCell className="min-w-[180px] max-w-[260px]">
        <div className="font-medium">{lead.form.companyName || "Company not given"}</div>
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
      <TableCell className="min-w-[110px] text-sm" title={lead.form.salaryText ?? undefined}>
        <div className="whitespace-nowrap">{salary || lead.form.salaryText || "—"}</div>
        <div className="text-xs text-muted-foreground">{genderLabel(lead.form.gender)}</div>
      </TableCell>
      <TableCell>
        <Badge className={`whitespace-nowrap ${AD_TONE_CLASSES[pill.tone]}`}>{pill.label}</Badge>
      </TableCell>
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
  onOpen: (lead: AdLeadItem) => void;
  onRelease: (lead: AdLeadItem) => void;
  onRemove: (lead: AdLeadItem) => void;
  onCampaign: (name: string) => void;
}> = ({ rows, dimmed, emptyText, onOpen, onRelease, onRemove, onCampaign }) => (
  <div className="overflow-x-auto">
    <Table className={dimmed ? "opacity-60" : undefined}>
      <TableHeader>
        <TableRow>
          <TableHead>Received</TableHead>
          <TableHead>Company · role · city · source</TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Salary</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Recruiter · account</TableHead>
          <TableHead className="text-right" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
              {emptyText}
            </TableCell>
          </TableRow>
        )}
        {rows.map((lead) => (
          <LeadRow
            key={lead.id}
            lead={lead}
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

export default LeadsTable;
