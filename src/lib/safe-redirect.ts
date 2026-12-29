/**
 * Returns `target` only if it points inside this site, "/" otherwise. The login
 * page reads it from the URL, so anyone could craft a link to another site.
 */
export function safeRedirectPath(target: string | null, origin: string): string {
  if (!target) return "/";
  try {
    const url = new URL(target, origin);
    return url.origin === origin ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}
