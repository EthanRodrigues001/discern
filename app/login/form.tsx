"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

const client = createAuthClient();
const NAMES: Record<string, string> = { github: "GitHub", google: "Google" };

export function LoginForm({ providers, passwordLogin }: { providers: string[]; passwordLogin: boolean }) {
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const signUp = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "up";
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    const res = signUp
      ? await client.signUp.email({ email, password, name: email.split("@")[0] })
      : await client.signIn.email({ email, password });
    if (res.error) setError(res.error.message ?? "Sign-in failed.");
    else location.assign("/sites");
  }

  return (
    <div className="flex flex-col gap-5">
      {providers.length > 0 && (
        <div className="flex flex-col gap-2">
          {providers.map((p) => (
            <Button key={p} variant="outline" onClick={() => client.signIn.social({ provider: p, callbackURL: "/sites" })}>
              Continue with {NAMES[p]}
            </Button>
          ))}
        </div>
      )}
      {providers.length > 0 && passwordLogin && <Separator />}
      {passwordLogin && (
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input id="password" name="password" type="password" autoComplete="current-password" minLength={8} required />
            </Field>
            <Field orientation="horizontal" className="flex-wrap">
              <Button type="submit" value="in">Sign in</Button>
              <Button type="submit" variant="outline" value="up">Create account</Button>
            </Field>
          </FieldGroup>
        </form>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
