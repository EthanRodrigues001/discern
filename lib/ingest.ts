import { channel, device, isBot } from "./classify.ts";
import type { Query } from "./stats.ts";

// shortcut: approximate per-site cap counted from the table; move to a real rate limiter when one site nears it.
const PER_MINUTE = 600;
const EVENT_NAME_MAX = 100;
const MAX_ONLINE = 1000;

const text = (v: unknown, max: number) => (typeof v === "string" && v ? v.slice(0, max) : null);

function decode(v: string | null) {
  if (!v) return null;
  try { return decodeURIComponent(v).slice(0, 100); } catch { return null; }
}

/** Returns the HTTP status for one tracker request. */
export async function ingest(query: Query, raw: string, headers: Headers): Promise<number> {
  if (raw.length > 4096) return 413;
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return 400; }

  const siteId = text(body?.site, 64);
  const type = body?.type;
  const path = text(body?.path, 500)?.split(/[?#]/)[0];
  if (!siteId || !path?.startsWith("/") ||
    (type !== "pageview" && type !== "engagement" && type !== "event" && type !== "heartbeat")) return 400;
  const name = type === "event" && typeof body.name === "string" ? body.name.trim() : null;
  if (type === "event" && (!name || name.length > EVENT_NAME_MAX || name.includes("\u0000"))) return 400;
  const visitor = text(body.visitor, 64);
  if (type === "heartbeat" && !visitor) return 400;

  const ua = headers.get("user-agent") ?? "";
  if (isBot(ua)) return 202;

  const { rows } = await query("select origin from site where id = $1", [siteId]);
  if (!rows[0]) return 404;
  if (headers.get("origin") !== rows[0].origin) return 403;

  if (type === "heartbeat") {
    // Reuse one row per visitor and reclaim expired rows during traffic, without a scheduled job.
    await query(
      `with saved as (
         insert into visitor_presence (site_id, visitor_id, path)
         select $1::text, $2::text, $3::text
         -- caps what faked heartbeats can store; new and existing visitors pause while a site is at it
         where (select count(*) from visitor_presence
                where site_id = $1 and last_seen > now() - interval '5 minutes') < ${MAX_ONLINE}
         on conflict (site_id, visitor_id) do update set path = excluded.path, last_seen = excluded.last_seen
         where visitor_presence.last_seen < excluded.last_seen - interval '30 seconds'
           or (visitor_presence.last_seen < excluded.last_seen and visitor_presence.path <> excluded.path)
         returning site_id, visitor_id
       ), expired as (
         select site_id, visitor_id from visitor_presence
         where last_seen < now() - interval '5 minutes'
           and (site_id, visitor_id) <> (select site_id, visitor_id from saved)
         order by last_seen limit 32 for update skip locked
       )
       delete from visitor_presence using expired
       where visitor_presence.site_id = expired.site_id and visitor_presence.visitor_id = expired.visitor_id`,
      [siteId, visitor, path],
    );
    return 202;
  }

  const referrer = text(body.referrer, 253)?.toLowerCase() ?? null;
  const source = text(body.source, 100);
  const medium = text(body.medium, 100);
  const ms = type === "engagement" ? Math.min(Math.max(Math.round(Number(body.ms)) || 0, 0), 1_800_000) : null;
  const d = device(ua);

  await query(
    `insert into event (site_id, type, visitor_id, session_id, path, referrer, source, medium, campaign,
       channel, country, region, city, device, browser, os, engaged_ms, name)
     select $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::text,
       $10::text, $11::text, $12::text, $13::text, $14::text, $15::text, $16::text, $17::integer, $18::text
     where (select count(*) from event where site_id = $1 and ts > now() - interval '1 minute') < ${PER_MINUTE}`,
    [
      siteId, type, visitor, text(body.session, 64), path, referrer, source, medium,
      text(body.campaign, 100), channel(referrer, source, medium),
      text(headers.get("x-vercel-ip-country"), 2), text(headers.get("x-vercel-ip-country-region"), 10),
      decode(headers.get("x-vercel-ip-city")), d.type, d.browser, d.os, ms, name,
    ],
  );
  return 202;
}
