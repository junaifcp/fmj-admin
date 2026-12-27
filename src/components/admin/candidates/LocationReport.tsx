import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { placeLabel, placeName } from "@/components/admin/users/places";
import { placeUsersHref } from "@/components/admin/users/userListUrl";
import type { DateRange } from "@/types/admin";
import type {
  CandidateDemographics,
  PlaceCount,
  SegmentCount,
} from "@/types/candidateMetrics";
import { Count } from "./QualityCard";

interface LocationReportProps {
  places: CandidateDemographics["places"];
  dateRange: DateRange;
  rangeLabel: string;
}

const FIRST_ROWS = 10;
const INDENT = ["pl-0", "pl-5", "pl-10"];

/** Candidates by where they live: a country opens to its states, a state to its cities. */
export const LocationReport: React.FC<LocationReportProps> = ({
  places,
  dateRange,
  rangeLabel,
}) => {
  const [open, setOpen] = useState<string[]>([]);
  // Long lists start with the largest; "" is the list of countries.
  const [full, setFull] = useState<string[]>([]);
  const toggle = (value: string) =>
    setOpen((o) =>
      o.includes(value) ? o.filter((v) => v !== value) : [...o, value],
    );

  const counts = (value: string, count: SegmentCount) => (
    <>
      <td className="py-1.5 pl-3 text-right tabular-nums">
        <Count
          value={count.total}
          href={placeUsersHref(value)}
          label={`${placeLabel(value)}, all time`}
          className="font-bold text-foreground"
        />
      </td>
      <td className="py-1.5 pl-3 text-right tabular-nums">
        <Count
          value={count.inRange}
          href={placeUsersHref(value, dateRange)}
          label={`${placeLabel(value)}, ${rangeLabel}`}
          className="font-bold text-primary"
        />
      </td>
    </>
  );

  const rows = (
    list: PlaceCount[],
    parent = "",
    depth = 0,
  ): React.ReactNode[] => {
    const shown = full.includes(parent) ? list : list.slice(0, FIRST_ROWS);
    const out = shown.flatMap((place) => {
      const isOpen = open.includes(place.value);
      const name = placeName(place);
      return [
        <tr key={place.value}>
          <th
            scope="row"
            className={`py-1.5 text-left font-normal ${INDENT[depth]}`}
          >
            {place.children ? (
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(place.value)}
                className="flex items-center gap-1 rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronRight
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    isOpen ? "rotate-90" : ""
                  }`}
                />
                {name}
              </button>
            ) : (
              <span className="block pl-5">{name}</span>
            )}
          </th>
          {counts(place.value, place)}
        </tr>,
        ...(isOpen && place.children
          ? rows(place.children, place.value, depth + 1)
          : []),
      ];
    });
    if (shown.length < list.length) {
      out.push(
        <tr key={`${parent}-more`}>
          <td colSpan={3} className={`py-1.5 ${INDENT[depth]}`}>
            <button
              type="button"
              onClick={() => setFull((f) => [...f, parent])}
              className="ml-5 rounded-sm text-sm text-muted-foreground underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Show {list.length - shown.length} more
              {parent && ` in ${placeLabel(parent)}`}
            </button>
          </td>
        </tr>,
      );
    }
    return out;
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Location</CardTitle>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <caption className="sr-only">Candidates by where they live</caption>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="pb-1 pl-5 text-left font-normal">
                Country, state, city
              </th>
              <th
                scope="col"
                className="whitespace-nowrap pb-1 pl-3 text-right font-normal"
              >
                All time
              </th>
              <th scope="col" className="pb-1 pl-3 text-right font-normal">
                {rangeLabel}
              </th>
            </tr>
          </thead>
          <tbody>{rows(places.countries)}</tbody>
          <tbody className="border-t">
            {[places.none, places.unknown].map((group) => (
              <tr key={group.value}>
                <th scope="row" className="py-1.5 pl-5 text-left font-normal">
                  {placeLabel(group.value)}
                </th>
                {counts(group.value, group)}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          “Not recognised” is a typed place we could not match to a country.
        </p>
      </CardContent>
    </Card>
  );
};
