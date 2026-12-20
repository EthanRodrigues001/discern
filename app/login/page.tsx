import { passwordLogin, providers } from "../../lib/auth-options.ts";
import { LoginForm } from "./form.tsx";

export const dynamic = "force-dynamic";

export default function Login() {
  return (
    <>
      <h1>Sign in</h1>
      {!providers.length && !passwordLogin && (
        <p className="error">No sign-in method is configured. See .env.example.</p>
      )}
      <LoginForm providers={providers} passwordLogin={passwordLogin} />
    </>
  );
}
