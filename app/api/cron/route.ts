import { pool } from "../../../lib/db.ts";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response(null, { status: 401 });
  }
  // shortcut: old events are deleted, not summarised; add daily rollups when history must outlive retention.
  const days = Number(process.env.RETENTION_DAYS) || 365;
  const { rowCount } = await pool.query("delete from event where ts < now() - make_interval(days => $1)", [days]);
  return Response.json({ deleted: rowCount });
}
