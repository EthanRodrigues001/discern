"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth.ts";
import { pool } from "../../lib/db.ts";
import { toOrigin } from "../../lib/origin.ts";

export async function addSite(form: FormData) {
  const user = await requireUser();
  const origin = toOrigin(String(form.get("url") ?? ""));
  if (!origin) redirect("/sites?error=1");
  const { rows } = await pool.query(
    `insert into site (id, user_id, name, origin) values ($1, $2, $3, $4)
     on conflict (user_id, origin) do update set name = site.name returning id`,
    [randomUUID(), user.id, new URL(origin).host, origin],
  );
  redirect(`/sites/${rows[0].id}`);
}
