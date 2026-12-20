"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../../lib/auth.ts";
import { createKey, MCP_KEY_LIMIT, revokeKey } from "../../lib/mcp-keys.ts";

type KeyState = { secret?: string; error?: string };

export async function createMcpKey(): Promise<KeyState> {
  const user = await requireUser();
  const secret = await createKey(user.id);
  if (!secret) return { error: `You can have up to ${MCP_KEY_LIMIT} active keys.` };
  revalidatePath("/settings");
  return { secret };
}

export async function revokeMcpKey(form: FormData) {
  const user = await requireUser();
  const id = form.get("id");
  if (typeof id !== "string") return;
  await revokeKey(user.id, id);
  revalidatePath("/settings");
}
