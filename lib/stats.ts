import { buckets, type Range } from "./range.ts";

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;

const WHERE = "site_id = $1 and ts >= $2 and ts < $3";

export async function totals(query: Query, siteId: string, from: Date, to: Date) {
  const { rows } = await query(
    `with s as (
       select count(*) filter (where type = 'pageview') as pv, coalesce(sum(engaged_ms), 0) as ms
       from event where ${WHERE} and session_id is not null group by session_id
     )
     select
       (select count(*) from event where ${WHERE} and type = 'pageview') as pageviews,
       (select count(distinct visitor_id) from event where ${WHERE} and type = 'pageview') as visitors,
       count(*) filter (where pv > 0) as sessions,
       count(*) filter (where pv = 1) as bounces,
       coalesce(avg(ms) filter (where pv > 0), 0) as engaged
     from s`,
    [siteId, from, to],
  );
  const r = rows[0];
  const sessions = Number(r.sessions);
  return {
    pageviews: Number(r.pageviews),
    visitors: Number(r.visitors),
    sessions,
    bounceRate: sessions ? Number(r.bounces) / sessions : 0,
    engagedMs: Math.round(Number(r.engaged)),
  };
}

export async function series(query: Query, siteId: string, from: Date, to: Date, unit: Range["unit"]) {
  const { rows } = await query(
    `select date_trunc($4, ts, 'UTC') as t, count(*) as n from event
     where ${WHERE} and type = 'pageview' group by 1`,
    [siteId, from, to, unit],
  );
  const counts = new Map(rows.map((r) => [new Date(r.t).getTime(), Number(r.n)]));
  return buckets(from, to, unit).map((t) => ({ t, n: counts.get(t) ?? 0 }));
}

// Fixed SQL expressions only: these are interpolated into the query.
export const DIMENSIONS = {
  pages: ["Pages", "path"],
  channels: ["Channels", "channel"],
  sources: ["Sources", "coalesce(source, referrer, 'Direct / unknown')"],
  referrers: ["Referrers", "referrer"],
  campaigns: ["Campaigns", "campaign"],
  countries: ["Countries", "coalesce(country, 'Unknown')"],
  regions: ["Regions", "country || '-' || region"],
  cities: ["Cities", "city"],
  devices: ["Devices", "device"],
  browsers: ["Browsers", "browser"],
  os: ["Operating systems", "os"],
} as const;

/** Pages count pageviews; everything else counts session entries (the first pageview of a session). */
export async function breakdown(query: Query, siteId: string, from: Date, to: Date, dim: keyof typeof DIMENSIONS) {
  const rowsFrom = dim === "pages"
    ? `event where ${WHERE} and type = 'pageview'`
    : `(select distinct on (coalesce(session_id, id::text)) * from event
        where ${WHERE} and type = 'pageview' order by coalesce(session_id, id::text), ts, id) e`;
  const { rows } = await query(
    `select label, count(*) as n from (select ${DIMENSIONS[dim][1]} as label from ${rowsFrom}) x
     where label is not null group by 1 order by 2 desc, 1 limit 10`,
    [siteId, from, to],
  );
  return rows.map((r) => ({ label: String(r.label), n: Number(r.n) }));
}
