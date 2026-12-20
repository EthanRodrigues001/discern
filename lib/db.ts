import pg from "pg";

const g = globalThis as unknown as { pool?: pg.Pool };

export const pool = (g.pool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 5,
}));
