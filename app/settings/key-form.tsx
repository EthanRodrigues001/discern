"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Copy } from "../sites/[id]/copy.tsx";
import { createMcpKey } from "./actions.ts";

export function KeyForm() {
  const [state, action, pending] = useActionState(createMcpKey, {});

  return (
    <div className="flex flex-col items-start gap-3">
      <form action={action}>
        <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create API key"}</Button>
      </form>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.secret && (
        <div role="status" className="flex w-full flex-col items-start gap-2 rounded-md bg-muted p-3">
          <p className="text-sm">Copy this key now. Discern only shows it when you create it.</p>
          <code className="text-xs wrap-anywhere">{state.secret}</code>
          <Copy key={state.secret} label="Copy API key" text={state.secret} />
        </div>
      )}
    </div>
  );
}
