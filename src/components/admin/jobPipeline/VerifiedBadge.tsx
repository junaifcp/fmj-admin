// Admin job pipeline 3.2: ported from employer-frontend/src/components/recruiter/VerifiedBadge.tsx; only imports changed.
// src/components/recruiter/VerifiedBadge.tsx
// Candidate verification 7.1: shown beside a candidate's name only when the
// API says identityVerified is true. Pending and unverified render nothing.
// Shield copied from candidate-frontend's ShieldIcon so the mark matches.
// Employer job flow 4.2 adds two shapes: `icon` (the shield alone, on light)
// and `onNavy` (a white-ringed green dot, for navy cards and photo areas).
import React from "react";
import { cn } from "@/lib/utils";

const Shield: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M12 2.75 4.75 5.6v5.65c0 4.5 3.05 8.4 7.25 9.95 4.2-1.55 7.25-5.45 7.25-9.95V5.6L12 2.75Z"
      fill="currentColor"
      fillOpacity={0.15}
    />
    <path d="m8.75 12.1 2.3 2.3 4.2-4.6" />
  </svg>
);

export const VerifiedBadge: React.FC<{
  verified?: boolean;
  variant?: "pill" | "icon" | "onNavy";
  className?: string;
}> = ({ verified, variant = "pill", className }) => {
  if (verified !== true) return null;
  if (variant === "icon") {
    return (
      <span
        role="img"
        aria-label="Verified"
        className={cn("inline-flex shrink-0 text-success", className)}
      >
        <Shield className="h-[18px] w-[18px]" />
      </span>
    );
  }
  if (variant === "onNavy") {
    return (
      <span
        role="img"
        aria-label="Verified"
        className={cn(
          "inline-flex shrink-0 rounded-full bg-success p-1 text-success-foreground ring-2 ring-white",
          className,
        )}
      >
        <Shield className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success",
        className,
      )}
    >
      <Shield className="h-3.5 w-3.5" />
      Verified
    </span>
  );
};
