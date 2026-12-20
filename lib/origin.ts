/** "example.com/x" -> "https://example.com"; null if it is not a web address. */
export function toOrigin(input: string): string | null {
  const s = input.trim();
  try {
    const url = new URL(s.includes("://") ? s : "https://" + s);
    return /^https?:$/.test(url.protocol) && url.hostname ? url.origin : null;
  } catch {
    return null;
  }
}
