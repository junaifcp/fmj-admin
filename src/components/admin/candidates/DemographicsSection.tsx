import React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { candidateMetricsApi } from "@/api/candidateMetrics";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DEMOGRAPHICS_KEY } from "@/components/admin/users/places";
import type { DateRange } from "@/types/admin";
import { AgeReport } from "./AgeReport";
import { LocationReport } from "./LocationReport";

interface DemographicsSectionProps {
  dateRange: DateRange;
  rangeLabel: string;
}

/** Candidate Dashboard: the age and location reports (CTO-423), loaded on their own. */
export const DemographicsSection: React.FC<DemographicsSectionProps> = ({
  dateRange,
  rangeLabel,
}) => {
  const { from, to } = dateRange;
  const { data, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: [DEMOGRAPHICS_KEY, from, to],
    queryFn: () => candidateMetricsApi.getDemographics(from, to),
    // Opened rows stay open while another range loads.
    placeholderData: keepPreviousData,
  });

  return (
    <section aria-labelledby="demographics-heading">
      <h2 id="demographics-heading" className="text-lg font-semibold">
        Age and Location
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        The date column counts candidates who signed up then. Select a number to
        see the people.
      </p>
      {isError ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center gap-3">
            Could not load the age and location reports.
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div
          aria-busy={!data || isPlaceholderData}
          className={`grid grid-cols-1 items-start gap-6 xl:grid-cols-2 ${
            isPlaceholderData ? "opacity-50" : ""
          }`}
        >
          {data ? (
            <>
              <AgeReport
                ages={data.ages}
                dateRange={dateRange}
                rangeLabel={rangeLabel}
              />
              <LocationReport
                places={data.places}
                dateRange={dateRange}
                rangeLabel={rangeLabel}
              />
            </>
          ) : (
            <>
              <Skeleton className="h-96 w-full" />
              <Skeleton className="h-96 w-full" />
            </>
          )}
        </div>
      )}
    </section>
  );
};
