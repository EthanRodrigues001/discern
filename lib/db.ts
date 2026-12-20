import pg from "pg";

const g = globalThis as unknown as { pool?: pg.Pool };

export const pool = (g.pool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 5,
}));

// Serialize count-and-insert operations for one user across server instances.
export async function withUserLock<T>(userId: string, work: (client: pg.PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query('select id from "user" where id = $1 for no key update', [userId]);
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
