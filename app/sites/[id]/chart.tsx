type Point = { t: number; n: number };

export function Chart({ now, prev, unit }: { now: Point[]; prev: Point[] | null; unit: "hour" | "day" }) {
  const max = Math.max(1, ...now.map((p) => p.n), ...(prev ?? []).map((p) => p.n));
  const label = (t: number) => new Date(t).toISOString().slice(0, unit === "hour" ? 16 : 10).replace("T", " ");
  const bar = (p: Point, i: number, x: number, w: number, fill: string, note: string) => (
    <rect key={note + i} x={i * 10 + x} y={100 - (p.n / max) * 100} width={w} height={(p.n / max) * 100} fill={fill}>
      <title>{`${label(p.t)} UTC: ${p.n} pageviews${note}`}</title>
    </rect>
  );
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${now.length * 10} 100`} preserveAspectRatio="none" role="img"
        aria-label={`Pageviews per ${unit}, highest ${max}`}>
        {now.map((p, i) => bar(p, i, 1, 8, "var(--accent)", ""))}
        {prev?.slice(0, now.length).map((p, i) => bar(p, i, 3.5, 3, "var(--muted)", " (previous period)"))}
      </svg>
      <p className="muted">{label(now[0].t)} to {label(now[now.length - 1].t)} UTC. Peak {max}.</p>
    </>
  );
}
