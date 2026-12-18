// Institute module 4.1: the Institutes table. A row (or Enter on it) opens the drawer.
import React from "react";
import type { AdminInstituteRow } from "@/types/institutesAdmin";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DELETED_BADGE_TITLE,
  INSTITUTE_TONE_CLASSES,
  fmtIstDate,
  instituteName,
  instituteStatusPill,
  linksText,
  typeText,
} from "./institutesFormat";

const InstituteRow: React.FC<{ row: AdminInstituteRow; onOpen: () => void }> = ({ row, onOpen }) => {
  const pill = instituteStatusPill(row);
  const name = instituteName(row.name);
  return (
    <TableRow
      className="cursor-pointer"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      tabIndex={0}
      aria-label={`Open ${name}`}
    >
      <TableCell className="min-w-[140px] max-w-[260px]">
        <div className={row.onboarded ? "font-medium" : "italic text-muted-foreground"}>{name}</div>
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm">{typeText(row.typeLabel)}</TableCell>
      <TableCell className="text-sm">{row.city || "—"}</TableCell>
      <TableCell className="max-w-[240px] truncate text-sm" title={row.ownerEmail}>
        {row.ownerEmail || "—"}
      </TableCell>
      <TableCell className="text-right tabular-nums">{row.students}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums" title="Links on / all links">
        {linksText(row.links)}
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm">{fmtIstDate(row.createdAt)}</TableCell>
      <TableCell className="whitespace-nowrap">
        <Badge
          className={INSTITUTE_TONE_CLASSES[pill.tone]}
          title={row.ownerDeleted ? DELETED_BADGE_TITLE : undefined}
        >
          {pill.label}
        </Badge>
        {row.isActive && !row.onboarded && !row.ownerDeleted && (
          <div className="mt-1 text-xs text-muted-foreground">Not set up</div>
        )}
        {!row.isActive && row.suspendedAt && (
          <div className="mt-1 text-xs text-muted-foreground">{fmtIstDate(row.suspendedAt)}</div>
        )}
      </TableCell>
    </TableRow>
  );
};

const InstitutesTable: React.FC<{
  rows: AdminInstituteRow[];
  dimmed: boolean;
  emptyText: string;
  onOpen: (row: AdminInstituteRow) => void;
}> = ({ rows, dimmed, emptyText, onOpen }) => (
  <div className="overflow-x-auto">
    <Table className={dimmed ? "opacity-60" : undefined}>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>City</TableHead>
          <TableHead>Owner email</TableHead>
          <TableHead className="text-right">Students</TableHead>
          <TableHead className="text-right">Links</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
              {emptyText}
            </TableCell>
          </TableRow>
        )}
        {rows.map((row) => (
          <InstituteRow key={row.id} row={row} onOpen={() => onOpen(row)} />
        ))}
      </TableBody>
    </Table>
  </div>
);

export default InstitutesTable;
