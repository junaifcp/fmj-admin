// src/components/admin/MetricCard.tsx
import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatRevenue } from "@/utils/dateFilters";

interface MetricCardProps {
  title: string;
  icon: React.ReactNode;
  total: number;
  newCount: number;
  isLoading: boolean;
  isFiltering: boolean;
  isRevenue?: boolean;
  iconColor?: string;
  filterLabel?: string;
  /** The period of the left number. */
  totalLabel?: string;
  /** The list behind each number. */
  totalHref?: string;
  newHref?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  icon,
  total,
  newCount,
  isLoading,
  isFiltering,
  isRevenue = false,
  iconColor = "text-navy-icon",
  filterLabel = "Yesterday",
  totalLabel = "All time",
  totalHref,
  newHref,
}) => {
  const formatValue = (value: number) => {
    if (isRevenue) {
      return formatRevenue(value);
    }
    return formatNumber(value);
  };

  const linked = (value: number, period: string, href?: string) =>
    href ? (
      <Link
        to={href}
        aria-label={`${title}, ${period}: ${formatValue(value)}. Open list`}
        className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {formatValue(value)}
      </Link>
    ) : (
      formatValue(value)
    );

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          <div className={iconColor}>{icon}</div>
        </CardHeader>
        <CardContent>
          <div className="flex justify-between items-center">
            <div>
              <Skeleton className="h-8 w-24 mb-1" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="text-right">
              <Skeleton className="h-8 w-16 mb-1" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <div className={iconColor}>{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="flex justify-between items-start">
          {/* Left Side: Total Count */}
          <div>
            <div className="text-2xl font-bold text-foreground">
              {linked(total, totalLabel, totalHref)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{totalLabel}</p>
          </div>

          {/* Right Side: New Count (if filtering) */}
          {isFiltering ? (
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">
                {linked(newCount, filterLabel, newHref)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{filterLabel}</p>
            </div>
          ) : (
            <div className="text-right">
              <div className="text-2xl font-bold text-muted-foreground/40">-</div>
              <p className="text-xs text-muted-foreground mt-1">No filter</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
