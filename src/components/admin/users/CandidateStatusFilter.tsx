import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  SEGMENT_GROUPS,
  toggleSegment,
  type CandidateSegment,
} from "./candidateSegments";

interface CandidateStatusFilterProps {
  value: CandidateSegment[];
  onChange: (value: CandidateSegment[]) => void;
}

export const CandidateStatusFilter: React.FC<CandidateStatusFilterProps> = ({
  value,
  onChange,
}) => (
  <div className="space-y-4">
    <Label>Candidate status</Label>
    {SEGMENT_GROUPS.map((group) => (
      <div
        key={group.title}
        role="group"
        aria-label={group.title}
        className="space-y-2"
      >
        <p className="text-sm text-muted-foreground">{group.title}</p>
        <div className="flex flex-wrap gap-2">
          {group.options.map((option) => {
            const on = value.includes(option.key);
            return (
              <Button
                key={option.key}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                onClick={() => onChange(toggleSegment(value, option.key))}
                className="rounded-full px-3 h-8 text-xs"
              >
                {option.label}
              </Button>
            );
          })}
        </div>
        {"hint" in group && (
          <p className="text-xs text-muted-foreground">{group.hint}</p>
        )}
      </div>
    ))}
  </div>
);
