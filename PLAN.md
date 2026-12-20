# Plan: open-source, cookieless web analytics

Status: phase 1 deployed at https://discern-mu.vercel.app. License AGPL-3.0, hosted on Vercel with Neon, stored random visitor ID.

## Goal
An open-source alternative to Talvess that anyone can self-host, with a paid hosted version later. Own code, name and design.

## Everything Talvess offers
From its public home, docs, pricing, sitemap and changelog pages. The live demo was not opened.

| Area | Features | Our phase |
|---|---|---|
| Setup | Google/GitHub sign-in, add website, one script tag, guides for HTML, Next.js, React, Vue, Nuxt, SvelteKit, Astro, Angular, installation checker | 1 |
| Core metrics | Pageviews, unique visitors, sessions, engaged time, bounce rate | 1 |
| Time | 24h, 7/30/90 days, custom range, hourly/daily, compare previous period | 1 |
| Breakdowns | Pages, referrers, channels, UTM campaigns, devices, countries/regions/cities | 1 |
| Dashboard | All-sites view, light/dark theme, public demo | 1 (demo 2) |
| AI referrals | ChatGPT, Claude, Perplexity, Gemini as their own channel | 1 |
| Realtime | Visitors active in the last five minutes and their latest pages | 2 (implemented) |
| Custom events | Named event counts by date range | 2 (implemented) |
| Export and API | CSV export; read-only Stats API (counts, pageviews, visitors, sessions, traffic, signups, revenue) with keys and rate limits | 2 |
| AI apps | MCP keys, agent setup prompts, integration skills | 1-2 (implemented) |
| Visitors | Latest 100 anonymous visitors, journey per visitor | 3 |
| Performance | Web Vitals, before/after each deploy | 3 |
| GitHub | Deployment markers on the chart | 3 |
| Signups | Server-confirmed signups, 30-day source attribution | 3 |
| Funnels | 2-5 steps within 7 days, 7-day signup rate | 3 |
| Revenue | Polar connection, manual payments/refunds API, multi-currency | 4 |
| Imports | Plausible and Simple Analytics history | 4 |
| Crawlers | Server-side AI/bot request collection | 4 |
| Hosted service | Plans by monthly events (from $9 for 100k), 7-day trial | 4 |

## Stack
- Next.js on Vercel: dashboard and API in one repo.
- Postgres (Neon free) with plain SQL through `pg`, so self-hosting works anywhere.
- Better Auth with GitHub and Google.
- Tracker: one small dependency-free script.
- No Vercel-only services, so a Docker setup stays possible.

## Data flow
`script.js` sends pageviews, engagement and named events to `POST /api/events`. Ingestion validates the request, checks the origin, applies a rate limit, drops bots and stores allowed activity in `event`. Visible tabs also send a heartbeat every two minutes. It refreshes one temporary row per site and visitor and clears expired presence during traffic. Visible dashboards poll their authenticated realtime endpoint every 30 seconds. Heartbeats and polling can keep Neon awake while tabs stay open. The IP is never stored.

A daily cron deletes events past retention. Summary tables come later.

## Free-tier limits
- Vercel Hobby is non-commercial only, and its cron jobs run at most once a day.
- Neon free is 100 compute-hours and 1 GB per project. A site with steady traffic keeps the database awake: 730 h x 0.25 CU is about 182 compute-hours, over the limit. Fine for a few quiet sites; a busy one needs a paid plan, another host or an event buffer.
- 1 GB holds roughly 2-3 million events (estimate, not measured).

## LLM system: an agent installs it for you
1. `llms.txt` and Markdown docs. (phase 1)
2. "Copy setup prompt" button with the site ID and framework steps. (phase 1)
3. A `SKILL.md` in the repo so coding agents know how to install. (phase 1)
4. Streamable HTTP MCP server with per-user keys: `list_sites`, `create_site`, `get_install_instructions`, `verify_install`, and `get_stats`. The agent registers the site, installs the tracker, checks for events, and reads analytics. (phase 2, implemented)

## Ideas beyond Talvess
- Alert when tracking stops or traffic spikes.
- Weekly email digest.
- Public share link for a dashboard.
- Automatic outbound-link, file-download and 404 events.
- One-click self-host deploy button.

## Phases
1. Sign in, add site, tracker, core metrics, breakdowns, AI channel, install checker, agent setup.
2. Realtime, custom events, and MCP server (implemented). CSV, Stats API, and share links remain.
3. Web Vitals, deploy markers, visitors, signups, funnels.
4. Revenue, imports, crawlers, billing and hosted cloud.
