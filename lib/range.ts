const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type Range = { key: string; from: Date; to: Date; prevFrom: Date; unit: "hour" | "day" };

const day = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + "T00:00:00Z") : NaN);

export function parseRange(p: { range?: string; from?: string; to?: string }, now = new Date()): Range {
  const today = Math.floor(now.getTime() / DAY) * DAY;
  let key = p.range ?? "7d";
  let from: number;
  let to = now.getTime();
  let unit: Range["unit"] = "day";

  const a = day(p.from);
  const b = day(p.to);
  if (key === "custom" && a <= b && b - a < 365 * DAY) {
    from = a;
    to = b + DAY;
  } else if (key === "24h") {
    from = Math.floor(to / HOUR) * HOUR - 23 * HOUR;
    unit = "hour";
  } else {
    if (key !== "30d" && key !== "90d") key = "7d";
    from = today - (parseInt(key) - 1) * DAY;
  }
  return { key, from: new Date(from), to: new Date(to), prevFrom: new Date(2 * from - to), unit };
}

/** Start of every bucket in [from, to), for filling gaps with zero. */
export function buckets(from: Date, to: Date, unit: Range["unit"]): number[] {
  const step = unit === "hour" ? HOUR : DAY;
  const out: number[] = [];
  for (let t = Math.floor(from.getTime() / step) * step; t < to.getTime(); t += step) out.push(t);
  return out;
}
