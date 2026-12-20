import { randomUUID } from "node:crypto";
import { withUserLock } from "./db.ts";
import { toOrigin } from "./origin.ts";

export const MCP_SITE_LIMIT = 25;

type Site = { id: string; name: string; origin: string };

export async function createSite(userId: string, url: string, limit?: number) {
  const origin = toOrigin(url);
  if (!origin) return { error: "invalid_url" } as const;

  return withUserLock(userId, async (client) => {
    const existing = await client.query<Site>(
      "select id, name, origin from site where user_id = $1 and origin = $2",
      [userId, origin],
    );
    if (existing.rows[0]) return { site: existing.rows[0] };

    if (limit !== undefined) {
      const { rows } = await client.query(
        "select count(*)::int as n from site where user_id = $1",
        [userId],
      );
      if (rows[0].n >= limit) return { error: "site_limit" } as const;
    }

    const { rows } = await client.query<Site>(
      `insert into site (id, user_id, name, origin) values ($1, $2, $3, $4)
       on conflict (user_id, origin) do update set name = site.name returning id, name, origin`,
      [randomUUID(), userId, new URL(origin).host, origin],
    );
    return { site: rows[0] };
  });
}
