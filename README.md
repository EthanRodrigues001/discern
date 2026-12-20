# Discern

Open-source, cookieless website analytics. Next.js, shadcn/ui, and Postgres. See [PLAN.md](PLAN.md) for what comes next.

**Works now:** add websites, one-script tracker, pageviews, visitors, sessions, engaged time, bounce rate, date ranges, custom event counts, and realtime visitors by page.

Track a custom event with `data-discern-event="resume_download"` on a clickable element or call `window.discern?.("resume_download")` in JavaScript.
with comparison, pages, sources, channels (including AI assistants), campaigns, locations, devices, agent setup prompt.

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
