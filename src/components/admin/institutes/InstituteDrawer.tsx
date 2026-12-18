// Institute module 4.1: one institute in a side sheet: details, student counts, every
// link (on/off, joins, Copy), and Suspend / Reactivate (locked decision 26). Admins
// can't edit an institute or see its students in the MVP. Toasts: sonner.
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, ExternalLink } from "lucide-react";
import { institutesAdminApi, institutesAdminKeys } from "@/api/institutesAdmin";
import type { AdminInstituteDetail, AdminInstituteInvite } from "@/types/institutesAdmin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReactivateInstituteDialog, SuspendInstituteDialog } from "./InstituteStatusDialogs";
import {
  DELETED_OWNER_TEXT,
  INSTITUTE_TONE_CLASSES,
  fmtIstDate,
  instituteName,
  instituteStatusPill,
  phoneText,
  studentsLine,
  SUSPENDED_LINKS_NOTE,
  suspendedLine,
  typeText,
} from "./institutesFormat";

const errText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Try again.");

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[130px_1fr] gap-2 py-1 text-sm">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="break-words">{children || "—"}</dd>
  </div>
);

async function copyLink(invite: AdminInstituteInvite) {
  try {
    await navigator.clipboard.writeText(invite.joinUrl);
    toast.success("Link copied");
  } catch {
    toast.error("Couldn't copy. Select the link and copy it by hand.");
  }
}

const LinksTable: React.FC<{ invites: AdminInstituteInvite[] }> = ({ invites }) =>
  invites.length === 0 ? (
    <p className="text-sm text-muted-foreground">No links yet.</p>
  ) : (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Link</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Joins</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {invites.map((inv) => (
          <TableRow key={inv.id}>
            <TableCell className="max-w-[220px]">
              <div className="truncate font-medium" title={inv.label}>
                {inv.label}
              </div>
              <div className="truncate text-xs text-muted-foreground" title={inv.joinUrl}>
                {inv.joinUrl}
              </div>
            </TableCell>
            <TableCell>
              <Badge className={INSTITUTE_TONE_CLASSES[inv.active ? "green" : "gray"]}>
                {inv.active ? "On" : "Off"}
              </Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">{inv.joinCount}</TableCell>
            <TableCell>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => void copyLink(inv)}
                aria-label={`Copy link ${inv.label}`}
                title="Copy link"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

const Body: React.FC<{ data: AdminInstituteDetail; onSuspend: () => void; onReactivate: () => void }> = ({
  data,
  onSuspend,
  onReactivate,
}) => {
  const { institute: inst, counts, invites } = data;
  const pill = instituteStatusPill(inst);
  const linksOn = invites.filter((i) => i.active).length;
  return (
    <div className="space-y-5 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={INSTITUTE_TONE_CLASSES[pill.tone]}>{pill.label}</Badge>
        {!inst.onboardedAt && <span className="text-sm text-muted-foreground">Details not filled in yet</span>}
      </div>

      {inst.suspended && (
        <Alert>
          <AlertDescription className="whitespace-pre-wrap">{suspendedLine(inst.suspended)}</AlertDescription>
        </Alert>
      )}
      {inst.ownerDeleted && (
        <Alert>
          <AlertDescription>{DELETED_OWNER_TEXT}</AlertDescription>
        </Alert>
      )}

      <section className="space-y-1">
        <h3 className="text-sm font-semibold">Details</h3>
        <dl>
          <Field label="Owner email">
            {inst.ownerEmail && (
              <a className="text-primary hover:underline" href={`mailto:${inst.ownerEmail}`}>
                {inst.ownerEmail}
              </a>
            )}
          </Field>
          <Field label="Type">{typeText(inst.typeLabel)}</Field>
          <Field label="City">{inst.city?.label}</Field>
          <Field label="Contact person">{inst.contactName}</Field>
          <Field label="Phone">{phoneText(inst.dialCode, inst.phone)}</Field>
          <Field label="Website">
            {inst.website && (
              <a
                className="inline-flex items-center gap-1 text-primary hover:underline"
                href={inst.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {inst.website.replace(/^https?:\/\//, "")}
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            )}
          </Field>
          <Field label="Signed up">{fmtIstDate(inst.createdAt)}</Field>
          <Field label="Details saved">{inst.onboardedAt ? fmtIstDate(inst.onboardedAt) : "Not yet"}</Field>
        </dl>
      </section>

      <Separator />
      <section className="space-y-1">
        <h3 className="text-sm font-semibold">Students</h3>
        <p className="text-sm">{studentsLine(counts)}</p>
        <p className="text-xs text-muted-foreground">Admins don't see the students' profiles here.</p>
      </section>

      <Separator />
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">
          Links <span className="font-normal text-muted-foreground">· {linksOn} on of {invites.length}</span>
        </h3>
        {!inst.isActive && invites.length > 0 && (
          <p className="text-xs text-muted-foreground">{SUSPENDED_LINKS_NOTE}</p>
        )}
        <LinksTable invites={invites} />
      </section>

      {!inst.ownerDeleted && (
        <div className="flex gap-2 border-t pt-4">
          {inst.isActive ? (
            <Button variant="outline" className="text-destructive" onClick={onSuspend}>
              Suspend…
            </Button>
          ) : (
            <Button variant="outline" onClick={onReactivate}>
              Reactivate…
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

const InstituteDrawer: React.FC<{ instituteId: string | null; onClose: () => void }> = ({
  instituteId,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: institutesAdminKeys.detail(instituteId ?? ""),
    queryFn: () => institutesAdminApi.get(instituteId!),
    enabled: !!instituteId,
  });
  const data = q.data;
  const name = data?.institute.name ?? "";
  const [dialog, setDialog] = useState<"suspend" | "reactivate" | null>(null);

  const status = useMutation({
    mutationFn: (v: { id: string; reason?: string }): Promise<{ isActive: boolean }> =>
      v.reason !== undefined ? institutesAdminApi.suspend(v.id, v.reason) : institutesAdminApi.reactivate(v.id),
    onSuccess: (_r, v) => {
      toast.success(v.reason !== undefined ? `${instituteName(name)} suspended` : `${instituteName(name)} reactivated`);
      setDialog(null);
      void queryClient.invalidateQueries({ queryKey: institutesAdminKeys.all });
    },
    onError: (e, v) =>
      toast.error(v.reason !== undefined ? "Couldn't suspend the institute" : "Couldn't reactivate the institute", {
        description: errText(e),
      }),
  });

  return (
    <>
      <Sheet open={!!instituteId} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{data ? instituteName(name) : "Institute"}</SheetTitle>
            <SheetDescription>
              {data ? [data.institute.typeLabel, data.institute.city?.label].filter(Boolean).join(" · ") || " " : " "}
            </SheetDescription>
          </SheetHeader>
          {q.isError ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errText(q.error)}</span>
                <Button variant="outline" size="sm" onClick={() => void q.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : !data ? (
            <div className="space-y-3 pt-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : (
            <Body data={data} onSuspend={() => setDialog("suspend")} onReactivate={() => setDialog("reactivate")} />
          )}
        </SheetContent>
      </Sheet>

      <SuspendInstituteDialog
        open={dialog === "suspend" && !!data}
        name={name}
        onCancel={() => setDialog(null)}
        onConfirm={async (reason) => {
          if (data) await status.mutateAsync({ id: data.institute.id, reason });
        }}
      />
      <ReactivateInstituteDialog
        open={dialog === "reactivate" && !!data}
        name={name}
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          if (data) await status.mutateAsync({ id: data.institute.id });
        }}
      />
    </>
  );
};

export default InstituteDrawer;
