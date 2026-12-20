import { createHash, randomBytes, randomUUID } from "node:crypto";
import { pool, withUserLock } from "./db.ts";

export const MCP_KEY_LIMIT = 5;
export const MCP_REQUEST_LIMIT = 60;
export const MCP_WINDOW_SECONDS = 60;

const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");

type Key = { id: string; created_at: Date; last_used_at: Date | null };

export async function listKeys(userId: string) {
  const { rows } = await pool.query<Key>(
    "select id, created_at, last_used_at from mcp_key where user_id = $1 order by created_at desc, id",
    [userId],
  );
  return rows;
}

export async function createKey(userId: string) {
  return withUserLock(userId, async (client) => {
    const secret = `dsc_${randomBytes(32).toString("base64url")}`;
    const { rowCount } = await client.query(
      `insert into mcp_key (id, user_id, secret_hash)
       select $1, $2, $3 where (select count(*) from mcp_key where user_id = $2) < $4`,
      [randomUUID(), userId, hashSecret(secret), MCP_KEY_LIMIT],
    );
    return rowCount ? secret : null;
  });
}

export async function revokeKey(userId: string, id: string) {
  await pool.query("delete from mcp_key where user_id = $1 and id = $2", [userId, id]);
}

export async function authenticateKey(authorization: string | null) {
  const secret = authorization?.match(/^Bearer (dsc_[A-Za-z0-9_-]{43})$/i)?.[1];
  if (!secret) return { status: 401 } as const;

  // The first admitted request starts a window and records last use. Later
  // requests only increment the counter until a full window has elapsed.
  const expired = "last_used_at is null or last_used_at <= statement_timestamp() - $3 * interval '1 second'";
  const { rows } = await pool.query<{ user_id: string | null; exists: boolean }>(
    `with admitted as (
       update mcp_key
       set window_requests = case when ${expired} then 1 else window_requests + 1 end,
           last_used_at = case when ${expired} then statement_timestamp() else last_used_at end
       where secret_hash = $1 and ((${expired}) or window_requests < $2)
       returning user_id
     )
     select (select user_id from admitted) as user_id,
            exists (select 1 from mcp_key where secret_hash = $1)`,
    [hashSecret(secret), MCP_REQUEST_LIMIT, MCP_WINDOW_SECONDS],
  );
  if (rows[0].user_id) return { status: 200, userId: rows[0].user_id } as const;
  return { status: rows[0].exists ? 429 : 401 } as const;
}
