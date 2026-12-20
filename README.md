# Discern

Open-source, cookieless website analytics. Next.js, shadcn/ui, and Postgres. See [PLAN.md](PLAN.md) for what comes next.

**Works now:** add websites, install a one-script tracker, and see pageviews, visitors, sessions, engaged time, bounce rate, custom events, and realtime visitors by page. Compare date ranges and break down traffic by pages, sources, channels (including AI assistants), campaigns, locations, and devices.

Track a custom event with `data-discern-event="resume_download"` on a clickable element or call `window.discern?.("resume_download")` in JavaScript.

## Connect a coding agent

Sign in and open **Settings** to create an MCP API key and copy the Claude Code command or JSON configuration. Discern shows each key once. Keep it in private client configuration and revoke it from Settings when you no longer need it.

The Streamable HTTP endpoint is `<BETTER_AUTH_URL>/api/mcp`. Send the key as `Authorization: Bearer <key>`. The five tools are `list_sites`, `create_site`, `get_install_instructions`, `verify_install`, and `get_stats`. Use the site ID returned by `list_sites` or `create_site`. Stats support `24h`, `7d`, `30d`, and `90d`. Installation verification reports the last event time and pageviews in the last 24 hours.

Accounts can have five active keys. MCP creation allows up to 25 websites per account, counting websites already registered in the dashboard. The endpoint allows 60 requests per key in a 60-second window starting with the first admitted request. Postgres shares the limit across instances and updates one key row per accepted request. Last-used time records the first request in each window. Bursts can straddle a window boundary. The limit applies to valid keys, so unauthenticated requests are outside this quota.

For an existing installation, rerun `npm run db:setup` with the target `DATABASE_URL` before deploying the MCP endpoint.

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `BETTER_AUTH_SECRET` and a sign-in method.
3. `npm run db:setup`
4. `npm run dev`

## Deploy to Vercel with Neon
1. Create a Neon database and copy its pooled connection string.
2. Run `npm run db:setup` once with that `DATABASE_URL`.
3. Import the repo in Vercel and set the variables from `.env.example`. `BETTER_AUTH_URL` is the production URL.

Vercel's Hobby plan is for non-commercial use. Location reports need Vercel's geo headers; elsewhere they show Unknown.

## Test
`npm test` and `npm run typecheck`

## License
AGPL-3.0
