const AI = ["chatgpt.com", "chat.openai.com", "claude.ai", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com"];
const SEARCH = ["bing.com", "duckduckgo.com", "search.yahoo.com", "yandex.ru", "yandex.com", "baidu.com", "ecosia.org", "search.brave.com"];
const SOCIAL = ["facebook.com", "instagram.com", "t.co", "x.com", "twitter.com", "linkedin.com", "lnkd.in", "reddit.com", "youtube.com", "news.ycombinator.com", "bsky.app", "threads.net"];

// utm_source is often a bare name rather than a host.
const SOCIAL_NAMES = ["facebook", "instagram", "twitter", "x", "linkedin", "reddit", "youtube", "threads", "bluesky"];

const within = (host: string, list: string[]) => list.some((d) => host === d || host.endsWith("." + d));

export function channel(referrer: string | null, source: string | null, medium: string | null): string {
  const host = referrer ?? "";
  const src = source?.toLowerCase() ?? "";
  const med = medium?.toLowerCase() ?? "";
  if (within(host, AI) || within(src, AI)) return "AI";
  if (med === "email" || host === "mail.google.com") return "Email";
  if (/^(cpc|ppc|paid.*|display)$/.test(med)) return "Paid";
  if (/(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) || within(host, SEARCH)) return "Search";
  if (within(host, SOCIAL) || within(src, SOCIAL) || SOCIAL_NAMES.includes(src) || med === "social") return "Social";
  return host || src ? "Referral" : "Direct / unknown";
}

export const isBot = (ua: string) => !ua || /bot|crawl|spider|headless|lighthouse|curl|wget|python|node-fetch/i.test(ua);

export function device(ua: string) {
  const os = /iphone|ipad|ipod/i.test(ua) ? "iOS"
    : /android/i.test(ua) ? "Android"
    : /windows/i.test(ua) ? "Windows"
    : /mac os/i.test(ua) ? "macOS"
    : /linux/i.test(ua) ? "Linux" : "Unknown";
  const browser = /edg(e|a|ios)?\//i.test(ua) ? "Edge"
    : /opr\/|opera/i.test(ua) ? "Opera"
    : /firefox|fxios/i.test(ua) ? "Firefox"
    : /chrome|crios/i.test(ua) ? "Chrome"
    : /safari/i.test(ua) ? "Safari" : "Unknown";
  const type = /ipad|tablet|android(?!.*mobile)/i.test(ua) ? "Tablet"
    : /mobi|iphone|ipod/i.test(ua) ? "Mobile" : "Desktop";
  return { os, browser, type };
}
