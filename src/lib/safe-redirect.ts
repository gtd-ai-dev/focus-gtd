/**
 * Only allow same-site relative paths as post-auth destinations (prevents open redirects
 * such as ?next=https://evil.com or ?next=//evil.com or ?next=/\evil.com).
 */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}
