import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SegmentCount } from "@/types/candidateMetrics";

export interface QualityRow {
  label: string;
  /** Missing when the server doesn't send it: shown as a dash, not 0. */
  count?: SegmentCount;
  /** The Users list with exactly these people. */
  totalHref?: string;
  rangeHref?: string;
}

interface QualityCardProps {
  title: string;
  icon: React.ReactNode;
  iconColor?: string;
  rows: QualityRow[];
  rangeLabel: string;
  note?: string;
  isLoading: boolean;
}

/** Full numbers (not 7.6K), so they can be compared with the list they open. */
export const Count: React.FC<{
  value?: number;
  href?: string;
  label: string;
  className: string;
}> = ({ value, href, label, className }) => {
  if (value === undefined) {
    return <span className="text-muted-foreground">–</span>;
  }
  const text = value.toLocaleString("en-IN");
  if (!href) return <span className={className}>{text}</span>;
  return (
    <Link
      to={href}
      aria-label={`${label}: ${text}. Open list`}
      className={`${className} rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {text}
    </Link>
  );
};

/** A dashboard card with one line per status, each with an all-time and a date-range count. */
export const QualityCard: React.FC<QualityCardProps> = ({
  title,
  icon,
  iconColor = "text-navy-icon",
  rows,
  rangeLabel,
  note,
  isLoading,
}) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-muted-foreground">
        {title}
      </CardTitle>
      <div className={iconColor}>{icon}</div>
    </CardHeader>
    <CardContent>
      <table className="w-full text-sm">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="pb-1 text-left font-normal">
              <span className="sr-only">Status</span>
            </th>
            <th scope="col" className="pb-1 text-right font-normal">
              All time
            </th>
            <th scope="col" className="pb-1 pl-3 text-right font-normal">
              {rangeLabel}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-1 text-left font-normal">
                {row.label}
              </th>
              <td className="py-1 text-right tabular-nums">
                {isLoading ? (
                  <Skeleton className="ml-auto h-5 w-12" />
                ) : (
                  <Count
                    value={row.count?.total}
                    href={row.totalHref}
                    label={`${title}, ${row.label}, all time`}
                    className="text-base font-bold text-foreground"
                  />
                )}
              </td>
              <td className="py-1 pl-3 text-right tabular-nums">
                {isLoading ? (
                  <Skeleton className="ml-auto h-5 w-10" />
                ) : (
                  <Count
                    value={row.count?.inRange}
                    href={row.rangeHref}
                    label={`${title}, ${row.label}, ${rangeLabel}`}
                    className="text-base font-bold text-primary"
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </CardContent>
  </Card>
);
