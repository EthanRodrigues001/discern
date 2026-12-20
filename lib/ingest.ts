import { channel, device, isBot } from "./classify.ts";
import type { Query } from "./stats.ts";

// shortcut: approximate per-site cap counted from the table; move to a real rate limiter when one site nears it.
const PER_MINUTE = 600;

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
  if (!siteId || !path?.startsWith("/") || (type !== "pageview" && type !== "engagement")) return 400;

  const ua = headers.get("user-agent") ?? "";
  if (isBot(ua)) return 202;

  const { rows } = await query("select origin from site where id = $1", [siteId]);
  if (!rows[0]) return 404;
  if (headers.get("origin") !== rows[0].origin) return 403;

  const referrer = text(body.referrer, 253)?.toLowerCase() ?? null;
  const source = text(body.source, 100);
  const medium = text(body.medium, 100);
  const ms = type === "engagement" ? Math.min(Math.max(Math.round(Number(body.ms)) || 0, 0), 1_800_000) : null;
  const d = device(ua);

  await query(
    `insert into event (site_id, type, visitor_id, session_id, path, referrer, source, medium, campaign,
       channel, country, region, city, device, browser, os, engaged_ms)
     select $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::text,
       $10::text, $11::text, $12::text, $13::text, $14::text, $15::text, $16::text, $17::integer
     where (select count(*) from event where site_id = $1 and ts > now() - interval '1 minute') < ${PER_MINUTE}`,
    [
      siteId, type, text(body.visitor, 64), text(body.session, 64), path, referrer, source, medium,
      text(body.campaign, 100), channel(referrer, source, medium),
      text(headers.get("x-vercel-ip-country"), 2), text(headers.get("x-vercel-ip-country-region"), 10),
      decode(headers.get("x-vercel-ip-city")), d.type, d.browser, d.os, ms,
    ],
  );
  return 202;
}
