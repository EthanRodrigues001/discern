import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "../../../lib/mcp.ts";
import { authenticateKey, MCP_WINDOW_SECONDS } from "../../../lib/mcp-keys.ts";
import { discernOrigin } from "../../../lib/prompt.ts";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16_384;
const NO_STORE = { "Cache-Control": "no-store" };

function rpcError(status: number, code: number, message: string) {
  return Response.json({ jsonrpc: "2.0", error: { code, message }, id: null }, { status, headers: NO_STORE });
}

async function handle(req: Request) {
  const origin = req.headers.get("origin");
  if (origin !== null && origin !== discernOrigin()) {
    return rpcError(403, -32000, "Origin forbidden.");
  }

  const auth = await authenticateKey(req.headers.get("authorization"));
  if (auth.status === 401) {
    return new Response(null, { status: 401, headers: { ...NO_STORE, "WWW-Authenticate": 'Bearer realm="Discern MCP"' } });
  }
  if (auth.status !== 200) {
    return new Response(null, { status: 429, headers: { ...NO_STORE, "Retry-After": String(MCP_WINDOW_SECONDS) } });
  }
  if (req.method !== "POST") {
    return new Response(null, { status: 405, headers: { ...NO_STORE, Allow: "POST" } });
  }

  // The SDK also accepts legacy JSON-RPC batches. Require one message per
  // request so a single request consumes exactly one slot in the key's quota.
  let bytes = 0;
  let parsedBody: unknown;
  try {
    const body = req.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > MAX_BODY_BYTES) controller.error(new Error("Request body too large"));
        else controller.enqueue(chunk);
      },
    }));
    parsedBody = await new Response(body).json();
  } catch {
    if (bytes > MAX_BODY_BYTES) return rpcError(413, -32000, "Request body too large.");
    return rpcError(400, -32700, "Invalid JSON.");
  }
  if (Array.isArray(parsedBody)) return rpcError(400, -32600, "Send one JSON-RPC message per request.");

  const server = createMcpServer(auth.userId);
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req, { parsedBody });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } finally {
    await server.close();
  }
}

export { handle as POST, handle as GET, handle as DELETE, handle as OPTIONS, handle as HEAD };
