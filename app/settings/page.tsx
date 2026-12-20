import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "../../lib/auth.ts";
import { listKeys, MCP_KEY_LIMIT } from "../../lib/mcp-keys.ts";
import { discernOrigin } from "../../lib/prompt.ts";
import { Copy } from "../sites/[id]/copy.tsx";
import { revokeMcpKey } from "./actions.ts";
import { KeyForm } from "./key-form.tsx";

function formatDate(date: Date | null) {
  return date ? date.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "Never";
}

export default async function Settings() {
  const user = await requireUser();
  const keys = await listKeys(user.id);
  const url = new URL("/api/mcp", discernOrigin()).href;
  const command = `claude mcp add --transport http discern "${url}" --header "Authorization: Bearer YOUR_DISCERN_KEY"`;
  const config = JSON.stringify({
    mcpServers: { discern: { type: "http", url, headers: { Authorization: "Bearer YOUR_DISCERN_KEY" } } },
  }, null, 2);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle><h2>MCP API keys</h2></CardTitle>
          <CardDescription>Connect a coding agent to your websites and analytics. You can have up to {MCP_KEY_LIMIT} active keys.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <KeyForm />
          {keys.length > 0 && (
            <Table aria-label="Active MCP API keys">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Created</TableHead>
                  <TableHead scope="col">Last used</TableHead>
                  <TableHead scope="col"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell>{formatDate(key.created_at)}</TableCell>
                    <TableCell>{formatDate(key.last_used_at)}</TableCell>
                    <TableCell className="text-right">
                      <form action={revokeMcpKey}>
                        <input type="hidden" name="id" value={key.id} />
                        <Button size="sm" variant="outline" type="submit"
                          aria-label={`Revoke key created ${formatDate(key.created_at)}`}>Revoke</Button>
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle><h2>Connect an MCP client</h2></CardTitle>
          <CardDescription>Keep your API key in your client’s private configuration.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <section className="flex flex-col items-start gap-2">
            <h3 className="text-sm font-medium">Claude Code</h3>
            <p className="text-sm text-muted-foreground">Replace YOUR_DISCERN_KEY with your API key, then run this in your project.</p>
            <pre className="w-full rounded-md bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere"><code>{command}</code></pre>
            <Copy label="Copy command" text={command} />
          </section>
          <section className="flex flex-col items-start gap-2">
            <h3 className="text-sm font-medium">JSON configuration</h3>
            <p className="text-sm text-muted-foreground">Replace YOUR_DISCERN_KEY with your API key.</p>
            <pre className="w-full rounded-md bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere"><code>{config}</code></pre>
            <Copy label="Copy JSON" text={config} />
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
