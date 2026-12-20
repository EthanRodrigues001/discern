import { notFound } from "next/navigation";
import { requireUser } from "../../../lib/auth.ts";
import { pool } from "../../../lib/db.ts";
import { agentPrompt, snippet } from "../../../lib/prompt.ts";
import { parseRange } from "../../../lib/range.ts";
import { breakdown, DIMENSIONS, series, totals, type Query } from "../../../lib/stats.ts";
import { Chart } from "./chart.tsx";
import { Copy } from "./copy.tsx";

type Search = { range?: string; from?: string; to?: string; compare?: string };

const RANGES = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", "90d": "90 days" };

const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};
const change = (now: number, before: number) =>
  before ? `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}%` : "no earlier data";

export default async function Site({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const search = await searchParams;
  const query: Query = (sql, p) => pool.query(sql, p);

  // Ownership check: never read a site by id alone.
  const site = (await query("select * from site where id = $1 and user_id = $2", [id, user.id])).rows[0];
  if (!site) notFound();

  const last = (await query("select max(ts) as ts from event where site_id = $1", [id])).rows[0].ts as Date | null;
  const range = parseRange(search);
  const compare = search.compare === "1";
  const names = Object.keys(DIMENSIONS) as (keyof typeof DIMENSIONS)[];
  const [now, before, points, prevPoints, tables] = await Promise.all([
    totals(query, id, range.from, range.to),
    compare ? totals(query, id, range.prevFrom, range.from) : null,
    series(query, id, range.from, range.to, range.unit),
    compare ? series(query, id, range.prevFrom, range.from, range.unit) : null,
    Promise.all(names.map((n) => breakdown(query, id, range.from, range.to, n))),
  ]);

  const app = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const link = (key: string, cmp: boolean) => {
    const q = new URLSearchParams({ range: key });
    if (key === "custom") {
      q.set("from", search.from ?? "");
      q.set("to", search.to ?? "");
    }
    if (cmp) q.set("compare", "1");
    return `?${q}`;
  };
  const metrics = [
    ["Pageviews", "pageviews", String],
    ["Unique visitors", "visitors", String],
    ["Sessions", "sessions", String],
    ["Engaged time", "engagedMs", duration],
    ["Bounce rate", "bounceRate", (v: number) => `${(v * 100).toFixed(1)}%`],
  ] as const;

  return (
    <>
      <h1>{site.name}</h1>
      <p className="muted">
        {last ? `Last event received ${last.toISOString().slice(0, 19).replace("T", " ")} UTC.` : "Waiting for the first visit."}
      </p>
      <details className="card" open={!last}>
        <summary>Install the tracker</summary>
        <p>Paste this into the &lt;head&gt; of every page on {site.origin}:</p>
        <pre>{snippet(app, id)}</pre>
        <Copy label="Copy snippet" text={snippet(app, id)} />{" "}
        <Copy label="Copy prompt for your AI agent" text={agentPrompt(app, id, site.origin)} />
        <p className="muted">Then visit your site and reload this page.</p>
      </details>

      <nav aria-label="Date range">
        {Object.entries(RANGES).map(([key, name]) => (
          <a key={key} href={link(key, compare)} aria-current={range.key === key ? "page" : undefined}>{name}</a>
        ))}
        <a href={link(range.key, !compare)} aria-current={compare ? "page" : undefined}>Compare previous</a>
      </nav>
      <form className="row">
        <input type="hidden" name="range" value="custom" />
        {compare && <input type="hidden" name="compare" value="1" />}
        <label>From<input type="date" name="from" defaultValue={search.from} required /></label>
        <label>To<input type="date" name="to" defaultValue={search.to} required /></label>
        <button>Apply</button>
      </form>

      <div className="card metrics">
        {metrics.map(([name, key, format]) => (
          <div key={key}>
            <span className="muted">{name}</span>
            <strong>{format(now[key])}</strong>
            {before && <span className="muted">{change(now[key], before[key])}</span>}
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Traffic over time</h2>
        <Chart now={points} prev={prevPoints} unit={range.unit} />
      </div>
      <div className="grid">
        {names.map((n, i) => (
          <section className="card" key={n}>
            <h2>{DIMENSIONS[n][0]}</h2>
            {tables[i].length ? (
              <table>
                <tbody>{tables[i].map((r) => <tr key={r.label}><td>{r.label}</td><td>{r.n}</td></tr>)}</tbody>
              </table>
            ) : <p className="muted">No data yet.</p>}
          </section>
        ))}
      </div>
    </>
  );
}
