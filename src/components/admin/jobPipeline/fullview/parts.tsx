// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/parts.tsx; only imports changed.
// Candidate full view 10.2: small pieces the sections share: the uppercase section
// title, the verified / not verified chip, and the thin progress bar.
import type { ElementType, ReactNode } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** "CAREER PATH" with its icon, and an optional note on the right ("2017 – now"). */
export function SectionTitle({
  icon: Icon,
  children,
  aside,
  as: Tag = "h2",
}: {
  icon: ElementType;
  children: ReactNode;
  aside?: ReactNode;
  as?: ElementType;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Tag className="flex shrink-0 items-center gap-2 text-[13px] font-bold uppercase leading-[18px] tracking-[0.06em] text-muted-foreground">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
        {children}
      </Tag>
      {aside && (
        <span className="text-right text-xs font-semibold leading-4 text-muted-foreground">
          {aside}
        </span>
      )}
    </div>
  );
}

/**
 * Green and solid when verified; white and dashed when not. The icon and the
 * words differ too (never colour alone): "Email not verified".
 */
export function TrustChip({
  label,
  verified,
  notVerifiedText = "not verified",
  shape = "pill",
}: {
  label: string;
  verified: boolean;
  /** Shown after the label when not verified; "" keeps only a screen-reader note. */
  notVerifiedText?: string;
  shape?: "pill" | "tag";
}) {
  const Icon = verified ? ShieldCheck : ShieldAlert;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold leading-4",
        shape === "pill" ? "rounded-full" : "rounded-md",
        verified
          ? "bg-fullview-successSoft px-[9px] py-1 text-fullview-success"
          : "border border-dashed border-fullview-lineStrong bg-card px-[9px] py-[3px] text-muted-foreground",
      )}
    >
      <Icon className="h-[13px] w-[13px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
      {label}
      {!verified &&
        (notVerifiedText ? (
          ` ${notVerifiedText}`
        ) : (
          <span className="sr-only"> (not verified)</span>
        ))}
      {verified && <span className="sr-only"> (verified)</span>}
    </span>
  );
}

/** A 5 px bar; `value` 0–100. Decorative: the number is always in the text. */
export function ThinBar({
  value,
  className,
}: {
  value: number;
  className: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[5px] overflow-hidden rounded-full bg-border"
    >
      <span
        className={cn("rounded-full", className)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </span>
  );
}
