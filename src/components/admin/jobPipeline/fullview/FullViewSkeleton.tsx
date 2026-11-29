// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/FullViewSkeleton.tsx; only imports changed.
// Candidate full view 10.2: placeholders for the sections while the view loads
// (the header comes from the cache at once: IdentityCard with `head` only).
import { Skeleton } from "@/components/ui/skeleton";

export function FullViewSkeleton({
  sections = ["contact", "stats", "career"],
}: {
  sections?: ("contact" | "stats" | "career" | "skills")[];
}) {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading profile">
      {sections.includes("contact") && (
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 flex-1 rounded-[14px]" />
          ))}
        </div>
      )}
      {sections.includes("stats") && (
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[62px] rounded-xl" />
          ))}
        </div>
      )}
      {sections.includes("career") && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-[86px] rounded-2xl" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}
      {sections.includes("skills") && (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
      )}
    </div>
  );
}
