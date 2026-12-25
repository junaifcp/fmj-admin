// The report's hourly charts (docs/email-marketing-ses 2.4), in IST hours. Sent and
// delivered share one chart; clicks are a small fraction of them, so they get their own
// chart rather than a second axis. Colours follow the entity (slots 1–3 of the
// reference palette, light and dark), and "Show the numbers" gives the table view.
import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MarketingCampaignReport } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "./audience";

type Hour = MarketingCampaignReport["hourly"][number];
const SERIES = {
  sent: { label: "Sent", color: "var(--series-1)" },
  delivered: { label: "Delivered", color: "var(--series-2)" },
  clicked: { label: "Clicked", color: "var(--series-3)" },
} as const;
type SeriesKey = keyof typeof SERIES;

const AXIS_TICK = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const hourLabel = (iso: string) => formatIst(iso, { hour: "numeric", hour12: true });
const fullHour = (iso: string) => formatIst(iso, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

function HourTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-foreground">{fullHour(String(label))} IST</p>
      {payload.map((p) => {
        const s = SERIES[p.dataKey as SeriesKey];
        return (
          <p key={String(p.dataKey)} className="flex items-center gap-2 text-foreground">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="text-muted-foreground">{s.label}</span>
            <span className="ml-auto font-medium tabular-nums">{formatCount(Number(p.value))}</span>
          </p>
        );
      })}
    </div>
  );
}

function Legend({ keys }: { keys: SeriesKey[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {keys.map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ background: SERIES[k].color }} aria-hidden />
          {SERIES[k].label}
        </li>
      ))}
    </ul>
  );
}

/** The series name at the line's last point, in text ink: Sent above, Delivered below. */
function endLabel(key: "sent" | "delivered", lastIndex: number) {
  function EndLabel(props: { x?: number | string; y?: number | string; index?: number }) {
    if (props.index !== lastIndex || props.x === undefined || props.y === undefined) return null;
    return (
      <text
        x={Number(props.x) - 6}
        y={Number(props.y) + (key === "sent" ? -8 : 16)}
        textAnchor="end"
        fontSize={12}
        fill="hsl(var(--foreground))"
      >
        {SERIES[key].label}
      </text>
    );
  }
  return EndLabel;
}

export function CampaignHourlyCharts({ hourly }: { hourly: Hour[] }) {
  const [table, setTable] = useState(false);
  const data = useMemo(() => hourly.map((h) => ({ ...h })), [hourly]);
  const many = data.length > 12;

  if (!data.length) {
    return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing sent yet.</p>;
  }

  return (
    <div
      className="space-y-4 [--series-1:#257de0] [--series-2:#f47230] [--series-3:#00b894] dark:[--series-1:#338ced] dark:[--series-2:#e76624] dark:[--series-3:#00a888]"
      data-testid="hourly-charts"
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <figure className="min-w-0 space-y-2 rounded-lg border p-4">
          <figcaption className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">Sent and delivered per hour</span>
            <Legend keys={["sent", "delivered"]} />
          </figcaption>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="hour" tickFormatter={hourLabel} tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={16} interval={many ? "preserveStartEnd" : 0} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => formatCount(Number(v))} allowDecimals={false} />
                <Tooltip content={<HourTooltip />} cursor={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 1, strokeDasharray: "3 3" }} />
                {(["sent", "delivered"] as const).map((k) => (
                  <Line
                    key={k}
                    type="monotone"
                    dataKey={k}
                    stroke={SERIES[k].color}
                    strokeWidth={2}
                    dot={data.length === 1 ? { r: 4, fill: SERIES[k].color, strokeWidth: 0 } : false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                    label={endLabel(k, data.length - 1) as never}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </figure>
        <figure className="min-w-0 space-y-2 rounded-lg border p-4">
          <figcaption className="text-sm font-semibold">Clicks per hour</figcaption>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap={2}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="hour" tickFormatter={hourLabel} tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={16} interval={many ? "preserveStartEnd" : 0} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => formatCount(Number(v))} allowDecimals={false} />
                <Tooltip content={<HourTooltip />} cursor={{ fill: "hsl(var(--muted))" }} />
                <Bar dataKey="clicked" fill={SERIES.clicked.color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>
      </div>

      <div>
        <Button variant="ghost" size="sm" onClick={() => setTable((t) => !t)} aria-expanded={table}>
          {table ? "Hide the numbers" : "Show the numbers"}
        </Button>
        {table && (
          <div className="mt-2 max-h-80 overflow-auto rounded-lg border" data-testid="hourly-table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hour (IST)</TableHead>
                  <TableHead className="text-right">Sent</TableHead>
                  <TableHead className="text-right">Delivered</TableHead>
                  <TableHead className="text-right">Clicked</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((h) => (
                  <TableRow key={h.hour}>
                    <TableCell className="whitespace-nowrap">{fullHour(h.hour)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCount(h.sent)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCount(h.delivered)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCount(h.clicked)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
