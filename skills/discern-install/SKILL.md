---
name: discern-install
description: Install the Discern analytics tracker in a web project. Use when the user asks to add Discern, or to add cookieless analytics from their Discern instance.
---

# Install Discern

Ask the user for two values from their Discern dashboard: the app URL and the website ID. Never invent them.

1. Find the one layout or HTML file that renders the `<head>` of every page.
2. Add the tracker exactly once:
   - HTML, Vue, Angular, Astro, SvelteKit: `<script defer src="APP_URL/script.js" data-website-id="ID"></script>`
   - Next.js: `next/script` in the root layout, with the same `src` and `data-website-id`.
   - Nuxt: `app.head.script` in `nuxt.config`.
3. Do not add manual pageview calls; route changes are tracked.
4. Update any Content-Security-Policy (`script-src`, `connect-src`) and the privacy notice (local and session storage).
5. For custom events the user requests, add `data-discern-event="resume_download"` to a clickable element or call `window.discern?.("resume_download")`. Use a name of 1–100 characters and avoid personal data. The Events card shows counts for the selected date range.
6. Show the diff. After deploy, the user visits the site and checks "Last event received" and the realtime visitor count. Visible pages send heartbeats automatically.
