import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AGE_OPTIONS } from "@/components/admin/users/candidateSegments";
import { segmentUsersHref } from "@/components/admin/users/userListUrl";
import type { DateRange } from "@/types/admin";
import type { CandidateDemographics } from "@/types/candidateMetrics";
import { Count } from "./QualityCard";

interface AgeReportProps {
  ages: CandidateDemographics["ages"];
  dateRange: DateRange;
  rangeLabel: string;
}

/** Candidates by age today: a bar per band, and "Not added" apart (it would flatten them). */
export const AgeReport: React.FC<AgeReportProps> = ({
  ages,
  dateRange,
  rangeLabel,
}) => {
  const bands = AGE_OPTIONS.filter((o) => o.key !== "age_none");
  const added = bands.reduce((sum, b) => sum + (ages[b.key]?.total ?? 0), 0);
  const largest = Math.max(1, ...bands.map((b) => ages[b.key]?.total ?? 0));
  const percent = (n: number) => {
    const share = added ? (n / added) * 100 : 0;
    return share > 0 && share < 1 ? "<1%" : `${Math.round(share)}%`;
  };

  const row = ({ key, label }: (typeof AGE_OPTIONS)[number]) => {
    const count = ages[key];
    const isBand = key !== "age_none";
    return (
      <tr key={key} className={isBand ? undefined : "border-t"}>
        <th
          scope="row"
          className="whitespace-nowrap py-1.5 pr-3 text-left font-normal"
        >
          {label}
        </th>
        <td className="w-full py-1.5" aria-hidden="true">
          {isBand && !!count?.total && (
            <div
              className="h-3 min-w-[2px] rounded-r bg-blue-500"
              style={{ width: `${(count.total / largest) * 100}%` }}
            />
          )}
        </td>
        <td className="py-1.5 pl-3 text-right tabular-nums">
          <Count
            value={count?.total}
            href={segmentUsersHref(key)}
            label={`Age, ${label}, all time`}
            className="font-bold text-foreground"
          />
        </td>
        <td className="py-1.5 pl-3 text-right tabular-nums text-muted-foreground">
          {isBand && count && percent(count.total)}
        </td>
        <td className="py-1.5 pl-3 text-right tabular-nums">
          <Count
            value={count?.inRange}
            href={segmentUsersHref(key, dateRange)}
            label={`Age, ${label}, ${rangeLabel}`}
            className="font-bold text-primary"
          />
        </td>
      </tr>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Age</CardTitle>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <caption className="sr-only">Candidates by age</caption>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="pb-1 text-left font-normal">
                <span className="sr-only">Age</span>
              </th>
              <td />
              <th
                scope="col"
                className="whitespace-nowrap pb-1 pl-3 text-right font-normal"
              >
                All time
              </th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">
                Share
              </th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">
                {rangeLabel}
              </th>
            </tr>
          </thead>
          <tbody>{AGE_OPTIONS.map(row)}</tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          Share is of the {added.toLocaleString("en-IN")} candidates who added a
          date of birth. “Check date” is a date that makes them younger than 14.
        </p>
      </CardContent>
    </Card>
  );
};
