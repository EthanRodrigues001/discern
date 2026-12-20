import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { passwordLogin, providers } from "../../lib/auth-options.ts";
import { LoginForm } from "./form.tsx";

export const dynamic = "force-dynamic";

export default function Login() {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle><h1>Sign in</h1></CardTitle>
      </CardHeader>
      <CardContent>
        {!providers.length && !passwordLogin ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>No sign-in method is configured. See .env.example.</AlertDescription>
          </Alert>
        ) : (
          <LoginForm providers={providers} passwordLogin={passwordLogin} />
        )}
      </CardContent>
    </Card>
  );
}
