import { notFound } from "next/navigation";
import { ChevronDownIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "../../../lib/auth.ts";
import { pool } from "../../../lib/db.ts";
import { agentPrompt, snippet } from "../../../lib/prompt.ts";
import { parseRange } from "../../../lib/range.ts";
import { breakdown, DIMENSIONS, ownedSite, series, totals, type Query } from "../../../lib/stats.ts";
import { deleteSite } from "../actions.ts";
import { Chart } from "./chart.tsx";
import { Copy } from "./copy.tsx";
import { RealtimeCard } from "./realtime.tsx";

type Search = { range?: string; from?: string; to?: string; compare?: string };

const RANGES = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", "90d": "90 days" };

const countries = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => (/^[A-Z]{2}$/.test(code) ? countries.of(code) ?? code : code);

const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};
const change = (now: number, before: number) =>
  before ? `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}%` : "no earlier data";

export default async function Site({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const search = await searchParams;
  const query: Query = (sql, p) => pool.query(sql, p);

  // Ownership check: never read a site by id alone.
  const site = await ownedSite(query, id, user.id);
  if (!site) notFound();

  const last = (await query("select max(ts) as ts from event where site_id = $1", [id])).rows[0].ts as Date | null;
  const range = parseRange(search);
  const compare = search.compare === "1";
  const names = Object.keys(DIMENSIONS) as (keyof typeof DIMENSIONS)[];
  const [now, before, points, prevPoints, tables] = await Promise.all([
    totals(query, id, range.from, range.to),
    compare ? totals(query, id, range.prevFrom, range.from) : null,
    series(query, id, range.from, range.to, range.unit),
    compare ? series(query, id, range.prevFrom, range.from, range.unit) : null,
    Promise.all(names.map((n) => breakdown(query, id, range.from, range.to, n))),
  ]);

  const app = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const tracker = snippet(app, id);
  const link = (key: string, cmp: boolean) => {
    const q = new URLSearchParams({ range: key });
    if (key === "custom") {
      q.set("from", search.from ?? "");
      q.set("to", search.to ?? "");
    }
    if (cmp) q.set("compare", "1");
    return `?${q}`;
  };
  const metrics = [
    ["Pageviews", "pageviews", String],
    ["Unique visitors", "visitors", String],
    ["Sessions", "sessions", String],
    ["Engaged time", "engagedMs", duration],
    ["Bounce rate", "bounceRate", (v: number) => `${(v * 100).toFixed(1)}%`],
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">{site.name}</h1>
        <p className="text-sm text-muted-foreground">
          {last ? `Last event received ${last.toISOString().slice(0, 19).replace("T", " ")} UTC.` : "Waiting for the first visit."}
        </p>
      </div>

      <Collapsible defaultOpen={!last}>
        <Card size="sm">
          <CardHeader>
            <CardTitle>
              <h2>
                <CollapsibleTrigger render={<Button variant="ghost" className="w-full justify-between" />}>
                  Install the tracker <ChevronDownIcon data-icon="inline-end" />
                </CollapsibleTrigger>
              </h2>
            </CardTitle>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm wrap-anywhere">Paste this into the &lt;head&gt; of every page on {site.origin}:</p>
              <pre className="rounded-md bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere"><code>{tracker}</code></pre>
              <div className="flex flex-wrap gap-2">
                <Copy label="Copy snippet" text={tracker} />
                <Copy label="Copy prompt for your AI agent" text={agentPrompt(app, id, site.origin)} />
              </div>
              <p className="text-sm text-muted-foreground">Then visit your site and reload this page.</p>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <RealtimeCard key={id} siteId={id} />

      <Card>
        <CardHeader>
          <CardTitle><h2>Date range</h2></CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Preset date range" className="flex flex-wrap gap-1">
              {Object.entries(RANGES).map(([key, name]) => (
                <a key={key} href={link(key, compare)} aria-current={range.key === key ? "page" : undefined}
                  className={buttonVariants({ variant: range.key === key ? "default" : "outline" })}>
                  {name}
                </a>
              ))}
            </nav>
            <a href={link(range.key, !compare)} aria-current={compare ? "true" : undefined}
              className={buttonVariants({ variant: compare ? "secondary" : "outline" })}>
              {compare ? "Comparing with previous" : "Compare previous"}
            </a>
          </div>
          <form method="get">
            <input type="hidden" name="range" value="custom" />
            {compare && <input type="hidden" name="compare" value="1" />}
            <FieldGroup className="grid grid-cols-1 items-end gap-3 min-[420px]:grid-cols-2 sm:max-w-lg sm:grid-cols-[1fr_1fr_auto]">
              <Field>
                <FieldLabel htmlFor="range-from">From</FieldLabel>
                <Input id="range-from" type="date" name="from" defaultValue={search.from} required />
              </Field>
              <Field>
                <FieldLabel htmlFor="range-to">To</FieldLabel>
                <Input id="range-to" type="date" name="to" defaultValue={search.to} required />
              </Field>
              <Button type="submit" variant={range.key === "custom" ? "default" : "outline"} className="justify-self-start">
                Apply custom range
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <section aria-label="Overview metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {metrics.map(([name, key, format]) => (
          <Card key={key} size="sm" className="min-w-0">
            <CardHeader>
              <CardDescription><h2>{name}</h2></CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-start gap-2">
              <p className="text-xl font-semibold tabular-nums wrap-anywhere sm:text-2xl">{format(now[key])}</p>
              {before && <Badge variant="secondary">{change(now[key], before[key])}</Badge>}
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle><h2>Traffic over time</h2></CardTitle>
          <CardDescription>Pageviews per {range.unit} (UTC)</CardDescription>
        </CardHeader>
        <CardContent>
          <Chart now={points} prev={prevPoints} unit={range.unit} />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {names.map((n, i) => (
          <Card key={n} className="min-w-0">
            <CardHeader>
              <CardTitle><h2>{DIMENSIONS[n][0]}</h2></CardTitle>
            </CardHeader>
            <CardContent>
              {tables[i].length ? (
                <Table aria-label={DIMENSIONS[n][0]}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{n === "events" ? "Name" : DIMENSIONS[n][0]}</TableHead>
                      <TableHead scope="col" className="text-right">{n === "events" ? "Count" : n === "pages" ? "Pageviews" : "Sessions"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tables[i].map((row) => (
                      <TableRow key={row.label}>
                        <TableCell className="whitespace-normal wrap-anywhere">{n === "countries" ? countryName(row.label) : row.label}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.n}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Empty className="p-4 md:p-4">
                  <EmptyHeader><EmptyTitle>No data yet</EmptyTitle></EmptyHeader>
                </Empty>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Delete website</summary>
        <form action={deleteSite} className="mt-3 flex flex-col items-start gap-3">
          <input type="hidden" name="id" value={id} />
          <label className="flex items-center gap-2 wrap-anywhere">
            <input type="checkbox" required /> Permanently delete {site.name} and all its data
          </label>
          <Button type="submit" variant="destructive">Delete website</Button>
        </form>
      </details>
    </div>
  );
}
