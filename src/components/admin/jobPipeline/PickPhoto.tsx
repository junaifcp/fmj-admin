// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/PickPhoto.tsx; only imports changed.
// Employer job flow 4.2: a card's photo area. The photo, or the initials in a
// circle on navy-light. Children are the corner badges.
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PickPhoto({
  name,
  initials,
  imageUrl,
  className,
  circleClassName,
  children,
}: {
  name: string;
  initials: string;
  imageUrl: string | null;
  /** Height and other sizing of the area. */
  className?: string;
  /** Size and text of the initials circle. */
  circleClassName?: string;
  children?: ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  const showImage = !!imageUrl && !broken;
  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden bg-navy-light",
        className,
      )}
    >
      {showImage ? (
        <img
          src={imageUrl!}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex items-center justify-center rounded-full bg-white/10 font-semibold text-primary-foreground/70",
            circleClassName,
          )}
        >
          {initials}
        </span>
      )}
      {children}
    </div>
  );
}
