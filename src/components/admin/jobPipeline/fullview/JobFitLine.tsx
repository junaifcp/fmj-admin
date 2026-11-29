// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/JobFitLine.tsx; only imports changed.
// Candidate full view 10.2: "Matches job: ✓ GST ✓ Tally Prime ✓ 5+ yrs · Missing: × Zoho Books".
// No % (locked). Hidden when the job has nothing to compare.
import { Check, X } from "lucide-react";
import type { PickFullView } from "@/types/jobPipelineFullView";

export function JobFitLine({ jobFit }: { jobFit: PickFullView["jobFit"] }) {
  const { matched, missing } = jobFit;
  if (!matched.length && !missing.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs leading-4">
      {matched.length > 0 && (
        <>
          <span className="text-muted-foreground">Matches job:</span>
          {matched.map((m) => (
            <span
              key={`m-${m}`}
              className="inline-flex items-center gap-[3px] font-semibold text-fullview-success"
            >
              <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
              {m}
            </span>
          ))}
        </>
      )}
      {missing.length > 0 && (
        <>
          <span className="text-muted-foreground">Missing:</span>
          {missing.map((m) => (
            <span
              key={`x-${m}`}
              className="inline-flex items-center gap-[3px] font-semibold text-muted-foreground"
            >
              <X className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
              {m}
            </span>
          ))}
        </>
      )}
    </div>
  );
}
