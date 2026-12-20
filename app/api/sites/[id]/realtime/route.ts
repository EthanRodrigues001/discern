import { auth } from "../../../../../lib/auth.ts";
import { pool } from "../../../../../lib/db.ts";
import { ownedSite, realtime, type Query } from "../../../../../lib/stats.ts";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return new Response(null, { status: 401 });

  const { id } = await params;
  const query: Query = (sql, args) => pool.query(sql, args);
  if (!await ownedSite(query, id, session.user.id)) return new Response(null, { status: 404 });

  return Response.json(await realtime(query, id), { headers: { "Cache-Control": "private, no-store" } });
}
