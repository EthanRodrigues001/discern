import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const endpoint = "https://discern.test/api/mcp";

test("Discern MCP route with PGlite", async (t) => {
  const db = new PGlite();
  const socket = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  await socket.start();
  let closePool: (() => Promise<void>) | undefined;
  t.after(async () => {
    await closePool?.();
    await socket.stop();
    await db.close();
  });
  process.env.DATABASE_URL = `postgres://postgres@${socket.getServerConn()}/postgres`;
  process.env.PG_POOL_MAX = "1";
  process.env.BETTER_AUTH_URL = new URL(endpoint).origin;

  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await db.exec('create table "user" (id text primary key); insert into "user" values (\'alice\'), (\'bob\')');
  await db.exec(schema);
  await db.exec(`
    insert into site (id, user_id, name, origin) values
      ('alice-site', 'alice', 'Alice', 'https://alice.test'),
      ('bob-site', 'bob', 'Bob', 'https://bob.test');
    insert into event (site_id, type, path, referrer, source, campaign, visitor_id, session_id, name) values
      ('alice-site', 'pageview', '/visitor-supplied', 'referrer.test', 'newsletter', 'spring', 'av', 'as', null),
      ('alice-site', 'event', '/', null, null, null, 'av', 'as', 'download'),
      ('bob-site', 'pageview', '/private', null, null, null, 'bv', 'bs', null)
  `);

  const route = await import("../app/api/mcp/route.ts");
  const { pool } = await import("../lib/db.ts");
  const { createKey, listKeys, revokeKey, MCP_KEY_LIMIT, MCP_REQUEST_LIMIT } = await import("../lib/mcp-keys.ts");
  const { MCP_SITE_LIMIT } = await import("../lib/sites.ts");
  closePool = () => pool.end();

  const key = await createKey("alice");
  assert.ok(key);
  await db.exec(schema);
  const [savedKey] = await listKeys("alice");
  assert.equal(savedKey.last_used_at, null);

  function post(secret: string | null, body: unknown, extra?: HeadersInit) {
    const headers = new Headers(extra);
    if (secret) headers.set("authorization", `Bearer ${secret}`);
    headers.set("accept", "application/json, text/event-stream");
    headers.set("content-type", "application/json");
    return route.POST(new Request(endpoint, { method: "POST", headers, body: JSON.stringify(body) }));
  }

  async function call(name: string, args: Record<string, unknown> = {}) {
    const res = await post(key, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.result, JSON.stringify(body));
    return body.result;
  }

  await t.test("key auth, revocation, and Origin validation", async () => {
    const message = { jsonrpc: "2.0", id: 1, method: "ping" };
    assert.equal((await post(null, message)).status, 401);
    assert.equal((await post(`dsc_${"a".repeat(43)}`, message)).status, 401);
    for (const origin of ["null", "https://other.test", "https://discern.test.other.test"]) {
      assert.equal((await post(key, message, { origin })).status, 403);
    }
    assert.equal((await post(key, message, { origin: "https://discern.test" })).status, 200);
    assert.equal((await post(key, [message, message])).status, 400);
    assert.equal((await post(key, "x".repeat(16_384))).status, 413);
    const firstUse = (await listKeys("alice"))[0].last_used_at;
    assert.ok(firstUse);
    await revokeKey("bob", savedKey.id);
    assert.equal((await post(key, message)).status, 200);
    assert.deepEqual((await listKeys("alice"))[0].last_used_at, firstUse);

    const revoked = await createKey("bob");
    assert.ok(revoked);
    const [bobKey] = await listKeys("bob");
    await revokeKey("bob", bobKey.id);
    assert.equal((await post(revoked, message)).status, 401);
  });

  await t.test("official SDK initialize, tools/list, and tools/call over the route", async () => {
    const client = new Client({ name: "discern-test", version: "0.1.0" });
    const methods: string[] = [];
    const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: { headers: { authorization: `Bearer ${key}` } },
      fetch: async (input, init) => {
        const req = new Request(input, init);
        if (req.method === "POST") {
          methods.push((await req.clone().json()).method);
          const res = await route.POST(req);
          assert.equal(res.headers.has("mcp-session-id"), false);
          return res;
        }
        assert.equal(req.method, "GET");
        return route.GET(req);
      },
    });
    try {
      await client.connect(transport);
      assert.equal(client.getServerVersion()?.name, "discern");
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((tool) => tool.name).sort(), [
        "create_site", "get_install_instructions", "get_stats", "list_sites", "verify_install",
      ]);
      const { structuredContent } = await client.callTool({ name: "list_sites", arguments: {} });
      assert.deepEqual(structuredContent, {
        sites: [{ id: "alice-site", name: "Alice", origin: "https://alice.test" }],
      });
      assert.deepEqual(methods, ["initialize", "notifications/initialized", "tools/list", "tools/call"]);
    } finally {
      await client.close();
    }
  });

  await t.test("site-specific tools hide other accounts and return owned data", async () => {
    const range = { range: "24h" };
    for (const name of ["get_install_instructions", "verify_install", "get_stats"]) {
      const foreign = await call(name, { ...range, site: "bob-site" });
      assert.equal(foreign.isError, true);
      assert.deepEqual(foreign, await call(name, { ...range, site: "missing" }));
    }
    const install = (await call("get_install_instructions", { site: "alice-site" })).structuredContent;
    assert.match(install.snippet, /https:\/\/discern\.test\/script\.js.*"alice-site"/);
    assert.match(install.agentPrompt, /https:\/\/alice\.test/);
    const status = (await call("verify_install", { site: "alice-site" })).structuredContent;
    assert.equal(status.pageviewsLast24h, 1);
    assert.ok(Number.isFinite(Date.parse(status.lastEventAt)));
    const stats = (await call("get_stats", { ...range, site: "alice-site" })).structuredContent;
    assert.equal(stats.totals.pageviews, 1);
    assert.equal(stats.previousTotals.pageviews, 0);
    assert.deepEqual(stats.breakdowns.pages, [{ label: "/visitor-supplied", n: 1 }]);
    assert.deepEqual(stats.breakdowns.referrers, [{ label: "referrer.test", n: 1 }]);
    assert.deepEqual(stats.breakdowns.sources, [{ label: "newsletter", n: 1 }]);
    assert.deepEqual(stats.breakdowns.campaigns, [{ label: "spring", n: 1 }]);
    assert.deepEqual(stats.breakdowns.events, [{ label: "download", n: 1 }]);
    assert.equal(stats.realtime.visitors, 1);
  });

  await t.test("site creation validates, scopes duplicates to the account, and enforces the cap", async () => {
    assert.equal((await call("create_site", { url: "javascript://example.test" })).isError, true);
    const result = await call("create_site", { url: "Bob.test/a?b=c" });
    assert.equal(result.structuredContent.site.origin, "https://bob.test");
    assert.notEqual(result.structuredContent.site.id, "bob-site");
    assert.deepEqual(await call("create_site", { url: "https://bob.test" }), result);
    await db.exec(`
      insert into site (id, user_id, name, origin)
      select 'seed-' || n, 'alice', 'Seed', 'https://seed-' || n || '.test'
      from generate_series(1, ${MCP_SITE_LIMIT - 2}) n
    `);
    assert.equal((await call("create_site", { url: "full.test" })).isError, true);
    assert.deepEqual(await call("create_site", { url: "https://bob.test" }), result);
    const { sites } = (await call("list_sites")).structuredContent;
    assert.equal(sites.length, MCP_SITE_LIMIT);
    assert.ok(sites.every((site: { id: string }) => site.id !== "bob-site"));
  });

  await t.test("active key cap and per-key rate limit", async () => {
    const limitedKey = await createKey("bob");
    assert.ok(limitedKey);
    const [limited] = await listKeys("bob");
    for (let i = 1; i < MCP_KEY_LIMIT; i++) assert.ok(await createKey("bob"));
    assert.equal(await createKey("bob"), null);

    // Start the key at the last slot to check the exact boundary without 60 round trips.
    await db.query("update mcp_key set last_used_at = now(), window_requests = $1 where id = $2", [
      MCP_REQUEST_LIMIT - 1, limited.id,
    ]);
    const message = { jsonrpc: "2.0", id: 1, method: "ping" };
    assert.equal((await post(limitedKey, message)).status, 200);
    const denied = await post(limitedKey, message);
    assert.equal(denied.status, 429);
    assert.equal(denied.headers.get("retry-after"), "60");
    assert.equal((await post(key, message)).status, 200);
    await db.exec("update mcp_key set last_used_at = now() - interval '61 seconds' where user_id = 'bob'");
    assert.equal((await post(limitedKey, message)).status, 200);
  });
});
