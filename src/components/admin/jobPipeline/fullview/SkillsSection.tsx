// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/SkillsSection.tsx; only imports changed.
// Candidate full view 10.2: every skill, job-matched first (the API's order). A
// skill used at work or in a course has a navy outline and a tick, explained by
// the caption under the chips. The first 12 show; "Show all" opens the rest.
import { useState } from "react";
import { Check, FileText } from "lucide-react";
import type { PickFullView } from "@/types/jobPipelineFullView";
import { SKILLS_SHOWN } from "./labels";
import { SectionTitle } from "./parts";

export function SkillsSection({ skills }: { skills: PickFullView["skills"] }) {
  const [all, setAll] = useState(false);
  if (!skills.length) return null;
  const shown = all ? skills : skills.slice(0, SKILLS_SHOWN);
  const anyUsed = skills.some((s) => s.usedAtWork);
  return (
    <section className="flex flex-col gap-2.5">
      <SectionTitle icon={FileText}>Skills</SectionTitle>
      <ul className="flex flex-wrap gap-2">
        {shown.map((s) =>
          s.usedAtWork ? (
            <li
              key={s.name}
              className="inline-flex items-center gap-[5px] rounded-full border-[1.5px] border-foreground bg-card px-[11px] py-[5px] text-[13px] font-semibold leading-[18px]"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
              {s.name}
              <span className="sr-only"> (used at work or in a course)</span>
            </li>
          ) : (
            <li
              key={s.name}
              className="rounded-full border border-border bg-muted px-[11px] py-[5px] text-[13px] font-medium leading-[18px]"
            >
              {s.name}
            </li>
          ),
        )}
      </ul>
      {skills.length > SKILLS_SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((a) => !a)}
          className="flex min-h-11 items-center self-start text-[13px] font-semibold text-foreground underline underline-offset-[3px]"
        >
          {all ? "Show fewer" : `Show all ${skills.length} skills`}
        </button>
      )}
      {anyUsed && (
        <p className="inline-flex items-center gap-1.5 text-xs leading-4 text-muted-foreground">
          <Check className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
          Used at work or in a course
        </p>
      )}
    </section>
  );
}
