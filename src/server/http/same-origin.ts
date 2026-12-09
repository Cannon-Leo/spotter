interface HeadersLike {
  get(name: string): string | null;
}

interface RequestLike {
  headers: HeadersLike;
}

/**
 * CSRF guard for state changing desk requests.
 *
 * Browsers attach `Origin` to every POST, so requiring it to match the host
 * the request was addressed to rejects a form or fetch posted from another
 * site. A missing or unparseable origin is refused rather than allowed: this
 * route issues member credentials, and failing open would defeat the check.
 */
export function isSameOriginRequest(request: RequestLike): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    // Includes the literal "null" origin sent by sandboxed documents.
    return false;
  }

  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = (forwardedHost?.split(',')[0] ?? request.headers.get('host') ?? '')
    .trim()
    .toLowerCase();

  return host.length > 0 && originHost === host;
}
