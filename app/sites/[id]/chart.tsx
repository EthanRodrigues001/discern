"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

type Point = { t: number; n: number };

const config = {
  current: { label: "Current period", color: "var(--chart-1)" },
  previous: { label: "Previous period", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function Chart({ now, prev, unit }: { now: Point[]; prev: Point[] | null; unit: "hour" | "day" }) {
  const label = (t: number) => new Date(t).toISOString().slice(0, unit === "hour" ? 16 : 10).replace("T", " ");
  const tick = (t: number) => new Date(t).toISOString().slice(unit === "hour" ? 11 : 5, unit === "hour" ? 16 : 10);
  const data = now.map((point, i) => ({
    time: point.t,
    current: point.n,
    previous: prev?.[i]?.n,
    previousTime: prev?.[i]?.t,
  }));
  const peak = Math.max(0, ...data.map((point) => Math.max(point.current, point.previous ?? 0)));

  return (
    <div className="flex flex-col gap-3">
      <ChartContainer config={config} className="h-60 w-full sm:h-72">
        <BarChart accessibilityLayer aria-label={`Pageviews per ${unit}`} data={data}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="time" tickFormatter={tick} minTickGap={24} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} width="auto" tickLine={false} axisLine={false} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, entries) => {
            const point = entries[0]?.payload;
            if (!point) return null;
            return (
              <div className="flex flex-col gap-1">
                <span>{label(point.time)} UTC</span>
                {point.previousTime !== undefined && <span>Previous: {label(point.previousTime)} UTC</span>}
              </div>
            );
          }} />} />
          {prev && <ChartLegend content={<ChartLegendContent />} />}
          <Bar dataKey="current" fill="var(--color-current)" radius={[3, 3, 0, 0]} maxBarSize={32} />
          {prev && <Bar dataKey="previous" fill="var(--color-previous)" radius={[3, 3, 0, 0]} maxBarSize={32} />}
        </BarChart>
      </ChartContainer>
      {now.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {label(now[0].t)} to {label(now[now.length - 1].t)} UTC. Peak {peak} pageviews per {unit}.
        </p>
      )}
    </div>
  );
}