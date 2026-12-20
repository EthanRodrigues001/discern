import { pool } from "../../../lib/db.ts";
import { ingest } from "../../../lib/ingest.ts";

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 4096) return new Response(null, { status: 413 });
  const status = await ingest((sql, params) => pool.query(sql, params), await req.text(), req.headers);
  return new Response(null, { status });
}
