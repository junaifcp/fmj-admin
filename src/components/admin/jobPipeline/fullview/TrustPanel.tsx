// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/TrustPanel.tsx; only imports changed.
// Candidate full view 10.2: "Trust · 9 of 11 verified" with a bar and Details.
// Open: the "Contact and ID" and "Career" chips (green solid = verified, dashed =
// not; pending and rejected proof read as not verified, from the API).
import { useId, useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import type { PickFullView } from "@/types/jobPipelineFullView";
import { percent } from "./labels";
import { ThinBar, TrustChip } from "./parts";

function Group({
  title,
  items,
  notVerifiedText,
}: {
  title: string;
  items: PickFullView["trust"]["contact"];
  notVerifiedText: string;
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold leading-4 text-muted-foreground">
        {title}
      </h3>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <li key={i.key}>
            <TrustChip
              label={i.label}
              verified={i.verified}
              notVerifiedText={notVerifiedText}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 10.3: the phone sheet's chips under Call / WhatsApp / Email ("Phone",
 * "Email not verified", …): the Contact and ID group, always shown.
 */
export function ContactTrustChips({
  trust,
}: {
  trust: PickFullView["trust"];
}) {
  if (!trust.contact.length) return null;
  return (
    <ul aria-label="Contact verification" className="-mt-2.5 flex flex-wrap gap-1.5">
      {trust.contact.map((i) => (
        <li key={i.key}>
          <TrustChip label={i.label} verified={i.verified} />
        </li>
      ))}
    </ul>
  );
}

export function TrustPanel({
  trust,
  defaultOpen = false,
}: {
  trust: PickFullView["trust"];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  if (!trust.total) return null;
  const title = `Trust · ${trust.verifiedCount} of ${trust.total} verified`;
  return (
    <div
      className={
        open
          ? "flex flex-col gap-3 rounded-[14px] border-[1.5px] border-border px-3 pb-3.5 pt-2.5"
          : ""
      }
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={
          open
            ? "flex w-full items-center gap-3 text-left text-foreground"
            : "flex min-h-14 w-full items-center gap-3 rounded-[14px] border-[1.5px] border-border bg-card px-3 py-2.5 text-left text-foreground hover:bg-muted/50"
        }
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-fullview-successSoft">
          <ShieldCheck
            className="h-5 w-5 text-fullview-success"
            aria-hidden="true"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
          <span className="text-[15px] font-semibold leading-5">{title}</span>
          <ThinBar
            value={percent(trust.verifiedCount, trust.total)}
            className="bg-fullview-success"
          />
        </span>
        {open ? (
          <span className="text-[13px] font-semibold underline underline-offset-[3px]">
            Hide
          </span>
        ) : (
          <span className="flex items-center gap-0.5 text-[13px] font-semibold">
            Details
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </button>
      {open && (
        <div id={id} className="flex flex-col gap-3">
          <Group
            title="Contact and ID"
            items={trust.contact}
            notVerifiedText="not verified"
          />
          <Group title="Career" items={trust.career} notVerifiedText="" />
        </div>
      )}
    </div>
  );
}
