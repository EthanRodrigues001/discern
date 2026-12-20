export const snippet = (app: string, siteId: string) =>
  `<script defer src="${app}/script.js" data-website-id="${siteId}"></script>`;

export const agentPrompt = (app: string, siteId: string, origin: string) => `Add Discern analytics to this project. The site is ${origin}.

1. Find the framework and the one place that renders <head> or the root layout on every page.
2. Add the tracker exactly once:
   - Plain HTML, Vue, Angular, Astro, SvelteKit: ${snippet(app, siteId)} in the shared <head> (index.html, app layout or app.html).
   - Next.js: import Script from "next/script" and render <Script src="${app}/script.js" data-website-id="${siteId}" strategy="afterInteractive" /> in the root layout.
   - Nuxt: add the same src and data-website-id to app.head.script in nuxt.config.
3. Route changes are tracked automatically. Do not add manual pageview calls.
4. If there is a Content-Security-Policy, add ${app} to script-src and connect-src.
5. If there is a privacy notice, mention that the site stores a random visitor ID in local storage and a session ID in session storage.

Show me the diff. After I deploy, I will open ${origin} and check that Discern shows the visit.`;
