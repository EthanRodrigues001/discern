import { readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { authOptions } from "../lib/auth-options.ts";
import { pool } from "../lib/db.ts";

// Auth tables first: site.user_id references "user".
const { runMigrations } = await getMigrations(authOptions);
await runMigrations();
await pool.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
await pool.end();
console.log("Database ready.");
