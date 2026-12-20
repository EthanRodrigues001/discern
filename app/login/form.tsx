"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";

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
    <>
      <p>
        {providers.map((p) => (
          <button key={p} onClick={() => client.signIn.social({ provider: p, callbackURL: "/sites" })}>
            Continue with {NAMES[p]}
          </button>
        ))}
      </p>
      {passwordLogin && (
        <form className="row" onSubmit={submit}>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" minLength={8} required /></label>
          <button className="primary" value="in">Sign in</button>
          <button value="up">Create account</button>
        </form>
      )}
      <p className="error" role="alert">{error}</p>
    </>
  );
}
