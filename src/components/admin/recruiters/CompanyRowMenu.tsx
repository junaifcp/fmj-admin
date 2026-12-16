// Admin Companies (Hiring → Companies): the row's action menu. Review opens
// the review drawer (as the old button did); Download CV drop saves the
// company's CV drop print poster (its employer's QR to the candidate app).
// Recruiter CRM 4.1: when a recruiter owns the company in the CRM, Reassign… moves
// it to another recruiter and Release… sends its unpaid jobs back to the Job desk.
// Lead flow 7.1: View proof opens a lead's payment proof image in a new tab (since locked 82
// it is the proof the recruiter attached on Mark as paid).
// Toasts use sonner: it is the only toaster mounted in fmj-admin.
import React, { useState } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, ClipboardCheck, FileImage, Loader2, MoreHorizontal, QrCode, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { crmAdminApi } from "@/api/crmAdmin";
import type { CrmCompanyOwner, RecruiterListRow } from "@/types/recruiterAdmin";
import { downloadCompanyCvDropPoster } from "./downloadCompanyCvDropPoster";
import { RecruiterPicker } from "./DeskActions";
import { ReasonDialog } from "./RecruiterBits";
import { personName } from "./recruiterFormat";

const GENERIC_ERROR = "Could not create the poster. Try again.";
const jobsText = (n: number) => `${n} job${n === 1 ? "" : "s"}`;

/** The server's reason for a 404 (no employer, unknown company); otherwise a generic line. */
function failureMessage(e: unknown): string {
  const err = e as { status?: number; message?: string };
  return err?.status === 404 && err.message ? err.message : GENERIC_ERROR;
}
const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

const CompanyRowMenu: React.FC<{
  companyId: string;
  companyName: string;
  onReview: () => void;
  /**
   * The CRM owner; Reassign and Release show only when there is one. Companies passes
   * null for a recruiter's own posting company (locked 53: the API refuses both).
   */
  crmOwner?: CrmCompanyOwner | null;
  /** Called after a reassign or release, to reload the list. */
  onCrmChanged?: () => void;
  /** The lead id when its payment has a proof image; shows View proof. */
  proofLeadId?: string | null;
}> = ({ companyId, companyName, onReview, crmOwner, onCrmChanged, proofLeadId }) => {
  const [preparing, setPreparing] = useState(false);
  const [mode, setMode] = useState<"reassign" | "release" | null>(null);
  const [picked, setPicked] = useState<RecruiterListRow | null>(null);

  const download = async () => {
    setPreparing(true);
    try {
      const drop = await downloadCompanyCvDropPoster(companyId);
      const notes = [
        drop.created ? "A CV drop code was created for this company." : null,
        drop.enabled ? null : "Note: the employer's CV drop link is off.",
        drop.suspended ? "Note: the employer is suspended, so the link won't open." : null,
      ].filter(Boolean);
      toast.success("CV drop poster downloaded", notes.length ? { description: notes.join(" ") } : undefined);
    } catch (e) {
      toast.error(failureMessage(e));
    } finally {
      setPreparing(false);
    }
  };

  /**
   * The proof is private, so it comes as a blob with the admin's token. The tab opens
   * first, inside the click, so pop-up blockers allow it; it gets the image when it lands.
   */
  const viewProof = async () => {
    if (!proofLeadId) return;
    const tab = window.open("", "_blank");
    setPreparing(true);
    try {
      const blob = await crmAdminApi.leadProof(proofLeadId);
      const url = URL.createObjectURL(blob);
      if (tab && !tab.closed) tab.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      const status = (e as { status?: number })?.status;
      toast.error("Could not open the proof", {
        description: status === 404 ? "This lead has no proof image." : "Try again.",
      });
    } finally {
      setPreparing(false);
    }
  };

  const open = (m: "reassign" | "release") => {
    setPicked(null);
    setMode(m);
  };
  const close = () => setMode(null);

  const reassign = async (reason: string) => {
    if (!picked) return;
    try {
      const r = await crmAdminApi.reassign(companyId, picked._id, reason);
      toast.success(`${companyName} now belongs to ${r.to.name}`, {
        description: `${jobsText(r.jobsMoved)} and their follow-ups moved from ${r.from.name}.`,
      });
      close();
      onCrmChanged?.();
    } catch (e) {
      toast.error("Could not reassign the company", { description: errorText(e) });
    }
  };

  const release = async (reason: string) => {
    try {
      const r = await crmAdminApi.release(companyId, reason);
      toast.success(`${companyName} released`, {
        description: `${jobsText(r.jobsUnassigned)} back on the Job desk.`,
      });
      close();
      onCrmChanged?.();
    } catch (e) {
      toast.error("Could not release the company", { description: errorText(e) });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${companyName}`} disabled={preparing}>
            {preparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onSelect={onReview}>
            <ClipboardCheck className="mr-2 h-4 w-4" />
            Review
          </DropdownMenuItem>
          <DropdownMenuItem disabled={preparing} onSelect={() => void download()}>
            <QrCode className="mr-2 h-4 w-4" />
            Download CV drop
          </DropdownMenuItem>
          {proofLeadId && (
            <DropdownMenuItem disabled={preparing} onSelect={() => void viewProof()}>
              <FileImage className="mr-2 h-4 w-4" />
              View proof
            </DropdownMenuItem>
          )}
          {crmOwner && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => open("reassign")}>
                <ArrowRightLeft className="mr-2 h-4 w-4" />
                Reassign…
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onSelect={() => open("release")}>
                <Undo2 className="mr-2 h-4 w-4" />
                Release…
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* The dialogs portal out, but React still bubbles their clicks to the table row
          (which opens the review drawer), so stop them here. */}
      {crmOwner && (
        <div onClick={(e) => e.stopPropagation()} className="contents">
          <ReasonDialog
            open={mode === "reassign"}
            title={`Reassign ${companyName}`}
            description={`Now with ${crmOwner.name}. The new recruiter gets every unpaid open job and its follow-ups; paid jobs stay assigned to ${crmOwner.name}.`}
            confirmLabel={picked ? `Reassign to ${personName(picked)}` : "Reassign"}
            confirmDisabled={!picked}
            onCancel={close}
            onConfirm={reassign}
          >
            <RecruiterPicker value={picked} onPick={setPicked} excludeId={crmOwner.recruiterUserId} />
          </ReasonDialog>
          <ReasonDialog
            open={mode === "release"}
            title={`Release ${companyName}?`}
            description={`Its unpaid jobs go back to the Job desk, and ${crmOwner.name}'s open follow-ups for them close. Paid jobs stay assigned to ${crmOwner.name}. History is kept.`}
            confirmLabel="Release"
            destructive
            onCancel={close}
            onConfirm={release}
          />
        </div>
      )}
    </>
  );
};

export default CompanyRowMenu;
