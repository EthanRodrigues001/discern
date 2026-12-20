"use server";

import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth.ts";
import { pool } from "../../lib/db.ts";
import { createSite } from "../../lib/sites.ts";

export async function deleteSite(form: FormData) {
  const user = await requireUser();
  // user_id in the WHERE is the ownership check; events go with the site (on delete cascade).
  await pool.query("delete from site where id = $1 and user_id = $2", [String(form.get("id")), user.id]);
  redirect("/sites");
}

export async function addSite(form: FormData) {
  const user = await requireUser();
  const result = await createSite(user.id, String(form.get("url") ?? ""));
  if (result.error) redirect("/sites?error=1");
  redirect(`/sites/${result.site.id}`);
}
