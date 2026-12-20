import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { channel } from "../lib/classify.ts";
import { ingest } from "../lib/ingest.ts";
import { toOrigin } from "../lib/origin.ts";
import { parseRange } from "../lib/range.ts";
import { breakdown, ownedSite, realtime, series, totals, type Query } from "../lib/stats.ts";

const UA = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130.0 Safari/537.36";

test("schema upgrades a populated pre-events database and can be applied twice", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  // Pin the pre-upgrade HEAD so the test also works after the upgrade is committed.
  const oldSchema = execFileSync("git", ["show", "b3b8f49de045bdc89832903a7c0a5b0d3f88e660:db/schema.sql"], { encoding: "utf8" });
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await db.exec('create table "user" (id text primary key)');
  await db.exec(oldSchema);
  await db.exec(`insert into "user" values ('u'); insert into site values ('s', 'u', 'a', 'https://a.test');
    insert into event (site_id, type, path, engaged_ms) values ('s', 'engagement', '/existing', 1234)`);
  await db.exec(schema);
  await db.exec(schema);
  await db.exec("insert into event (site_id, type, path, name) values ('s', 'event', '/new', 'download')");
  assert.deepEqual((await db.query("select type, path, engaged_ms, name from event order by id")).rows, [
    { type: "engagement", path: "/existing", engaged_ms: 1234, name: null },
    { type: "event", path: "/new", engaged_ms: null, name: "download" },
  ]);
  await assert.rejects(db.exec("insert into event (site_id, type, path) values ('s', 'invalid', '/')"), /event_type_allowed/);
});

test("channels, origins and ranges", () => {
  assert.equal(channel("chatgpt.com", null, null), "AI");
  assert.equal(channel("gemini.google.com", null, null), "AI");
  assert.equal(channel("www.google.co.in", null, null), "Search");
  assert.equal(channel("notgoogle.example", null, null), "Referral");
  assert.equal(channel(null, "LinkedIn", null), "Social");
  assert.equal(channel(null, "news", null), "Referral");
  assert.equal(channel(null, null, null), "Direct / unknown");
  assert.equal(toOrigin("Example.com/path"), "https://example.com");
  assert.equal(toOrigin("javascript://alert(1)"), null);
  const now = new Date("2026-12-20T12:00:00Z");
  const r = parseRange({ range: "7d" }, now);
  assert.equal(r.from.toISOString(), "2026-12-14T00:00:00.000Z");
  assert.equal(r.from.getTime() - r.prevFrom.getTime(), r.to.getTime() - r.from.getTime());
  assert.equal(parseRange({ range: "custom", from: "bad", to: "2026-01-01" }, now).key, "7d");
});

test("events are validated, stored and reported", async () => {
  const db = new PGlite();
  await db.exec('create table "user" (id text primary key)');
  await db.exec(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  await db.exec(`insert into "user" values ('u'); insert into site values ('s', 'u', 'a', 'https://a.test')`);
  const query: Query = (sql, params) => db.query(sql, params as any[]);
  const headers = new Headers({ origin: "https://a.test", "user-agent": UA, "x-vercel-ip-country": "IN" });
  const post = (data: object, h = headers) => ingest(query, JSON.stringify({ site: "s", ...data }), h);

  const view = { type: "pageview", visitor: "v1", session: "one", path: "/" };
  assert.equal(await post({ ...view, referrer: "claude.ai" }), 202);
  assert.equal(await post({ ...view, path: "/pricing?secret=1" }), 202);
  assert.equal(await post({ type: "engagement", visitor: "v1", session: "one", path: "/", ms: 4000 }), 202);
  assert.equal(await post({ ...view, visitor: "v2", session: "two" }), 202);
  assert.equal(await post(view, new Headers({ origin: "https://evil.test", "user-agent": UA })), 403);
  assert.equal(await post(view, new Headers({ origin: "https://a.test", "user-agent": "Googlebot" })), 202);
  assert.equal(await post({ ...view, site: "nope" }), 404);
  assert.equal(await post({ ...view, path: "x" }), 400);
  assert.equal(await ingest(query, "not json", headers), 400);

  const event = { ...view, type: "event", name: " download ", ms: 99999 };
  assert.equal(await post({ ...event, path: "/download" }), 202);
  assert.equal(await post({ ...event, visitor: "v3", session: "three", path: "/download" }), 202);
  for (const name of [undefined, 42, " ", "x".repeat(101), "bad\u0000name"]) {
    assert.equal(await post({ ...event, name }), 400);
  }
  assert.equal(await post(event, new Headers({ origin: "https://evil.test", "user-agent": UA })), 403);
  assert.equal(await post(event, new Headers({ origin: "https://a.test", "user-agent": "Googlebot" })), 202);

  const from = new Date(Date.now() - 3_600_000);
  const to = new Date(Date.now() + 60_000);
  assert.deepEqual(await totals(query, "s", from, to), {
    pageviews: 3, visitors: 2, sessions: 2, bounceRate: 0.5, engagedMs: 2000,
  });
  assert.deepEqual(await breakdown(query, "s", from, to, "channels"),
    [{ label: "AI", n: 1 }, { label: "Direct / unknown", n: 1 }]);
  assert.deepEqual(await breakdown(query, "s", from, to, "pages"),
    [{ label: "/", n: 2 }, { label: "/pricing", n: 1 }]);
  assert.deepEqual(await breakdown(query, "s", from, to, "countries"), [{ label: "IN", n: 2 }]);
  assert.deepEqual(await breakdown(query, "s", from, to, "events"), [{ label: "download", n: 2 }]);
  assert.equal((await series(query, "s", from, to, "hour")).reduce((a, p) => a + p.n, 0), 3);

  assert.equal((await ownedSite(query, "s", "u")).name, "a");
  assert.equal(await ownedSite(query, "s", "other"), undefined);
  await db.exec("update event set ts = now() - interval '6 minutes' where visitor_id = 'v2'");
  await db.exec("insert into visitor_presence values ('s', 'expired', '/old', now() - interval '6 minutes')");
  const heartbeat = { type: "heartbeat", visitor: "v2", path: "/reading" };
  assert.equal(await post(heartbeat), 202);
  assert.equal(await post(heartbeat), 202);
  assert.deepEqual((await db.query("select visitor_id, path from visitor_presence")).rows, [
    { visitor_id: "v2", path: "/reading" },
  ]);
  assert.deepEqual(await realtime(query, "s"), {
    visitors: 3, pages: [{ path: "/download", n: 2 }, { path: "/reading", n: 1 }],
  });
  assert.deepEqual(await realtime(query, "other"), { visitors: 0, pages: [] });
  assert.equal((await db.query<{ n: number }>("select count(*)::int as n from event")).rows[0].n, 6);
  await db.exec("update visitor_presence set last_seen = now() - interval '6 minutes'");
  assert.equal((await realtime(query, "s")).visitors, 2);

  await db.exec("insert into event (site_id, type, path) select 's', 'pageview', '/' from generate_series(1, 600)");
  assert.equal(await post({ ...event, name: "rate_limited" }), 202);
  assert.deepEqual(await breakdown(query, "s", from, to, "events"), [{ label: "download", n: 2 }]);
  await db.exec("insert into visitor_presence (site_id, visitor_id, path) select 's', 'fake' || g, '/' from generate_series(1, 1000) g");
  assert.equal(await post({ type: "heartbeat", visitor: "late", path: "/" }), 202);
  assert.equal((await query("select 1 from visitor_presence where visitor_id = 'late'")).rows.length, 0);
  await db.close();
});

test("tracker sends pageviews on load and route change, with engagement", async () => {
  const sent: any[] = [];
  const listeners: Record<string, (...args: any[]) => void> = {};
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  let clock = 1000;
  let heartbeat = () => {};
  class Element {
    closest(selector: string) {
      return selector === "[data-discern-event]" ? { getAttribute: () => "click_event" } : null;
    }
  }
  const location = { pathname: "/", search: "?utm_source=news", hostname: "a.test" };
  const context = {
    location, URL, URLSearchParams, JSON, Math, Element,
    window: {} as { discern?: (name: string) => void },
    setInterval: (fn: () => void) => { heartbeat = fn; },
    Date: { now: () => clock },
    localStorage: store(),
    sessionStorage: store(),
    navigator: { sendBeacon: (_: string, body: string) => sent.push(JSON.parse(body)) > 0 },
    history: { pushState: (_s: unknown, _t: unknown, url: string) => void (location.pathname = url), replaceState() {} },
    addEventListener: (name: string, fn: () => void) => void (listeners[name] = fn),
    document: {
      referrer: "https://claude.ai/chat",
      visibilityState: "visible",
      addEventListener: (name: string, fn: (...args: any[]) => void) => void (listeners[name] = fn),
      currentScript: { src: "https://d.test/script.js", getAttribute: () => "s" },
    },
  };
  vm.runInNewContext(await readFile(new URL("../public/script.js", import.meta.url), "utf8"), context);
  clock += 5000;
  context.history.pushState(null, "", "/next");
  context.history.pushState(null, "", "/next");
  clock += 2000;
  listeners.pagehide();

  assert.deepEqual(sent.map((e) => [e.type, e.path, e.ms]), [
    ["pageview", "/", undefined], ["engagement", "/", 5000], ["pageview", "/next", undefined], ["engagement", "/next", 2000],
  ]);
  assert.equal(sent[0].referrer, "claude.ai");
  assert.equal(sent[0].source, "news");
  assert.equal(sent[0].visitor, sent[2].visitor);
  assert.equal(sent[0].session, sent[2].session);

  location.search = "?utm_source=linkedin";
  context.history.pushState(null, "", "/from-linkedin");
  location.search = "";
  context.history.pushState(null, "", "/after");
  const [linked, after] = sent.filter((e) => e.type === "pageview").slice(-2);
  assert.notEqual(linked.session, sent[2].session);
  assert.equal(after.session, linked.session);

  location.search = "?utm_source=linkedin&utm_campaign=job-hunt";
  context.history.pushState(null, "", "/campaign");
  assert.notEqual(sent.at(-1).session, linked.session);
  const campaignSession = sent.at(-1).session;
  context.window.discern?.("download");
  listeners.click({ target: new Element() });
  heartbeat();
  clock += 1500;
  context.document.visibilityState = "hidden";
  listeners.visibilitychange();
  heartbeat();
  assert.deepEqual(sent.slice(-4).map((e) => [e.type, e.name, e.session, e.ms]), [
    ["event", "download", campaignSession, undefined],
    ["event", "click_event", campaignSession, undefined],
    ["heartbeat", undefined, undefined, undefined],
    ["engagement", undefined, campaignSession, 1500],
  ]);

  clock += 29 * 60_000;
  context.window.discern?.("keep_session");
  clock += 2 * 60_000;
  location.search = "";
  context.history.pushState(null, "", "/later");
  assert.equal(sent.at(-1).session, campaignSession);
});
