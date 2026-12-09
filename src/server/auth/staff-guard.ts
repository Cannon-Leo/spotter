/**
 * The staff session cookie name lives here, with no runtime imports, so
 * `proxy.ts` can share it without pulling Prisma or `next/headers` into the
 * proxy bundle. A drifted copy would make the desk guard fail open.
 */
export const STAFF_SESSION_COOKIE = 'spotter_staff_session';

export const DESK_LOGIN_PATH = '/desk/login';
export const DESK_API_LOGIN_PATH = '/api/desk/login';

export type DeskGuardDecision =
  | { action: 'allow' }
  | { action: 'redirect'; to: string }
  | { action: 'unauthorized' };

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * Optimistic route guard for the receptionist screens.
 *
 * This is deliberately cheap: it checks only whether the staff session cookie
 * is present. The full check (signature, database row, revocation, role and
 * inactivity) still runs in `getStaffSession()` inside the page and every route
 * handler. Proxy is a first line, never the authorization itself.
 */
export function decideDeskAccess(
  pathname: string,
  hasStaffSessionCookie: boolean
): DeskGuardDecision {
  const path = normalizePathname(pathname);

  // The sign in page and its handler must stay reachable without a session.
  if (path === DESK_LOGIN_PATH || path === DESK_API_LOGIN_PATH) {
    return { action: 'allow' };
  }

  if (hasStaffSessionCookie) {
    return { action: 'allow' };
  }

  if (path.startsWith('/api/desk')) {
    return { action: 'unauthorized' };
  }

  return { action: 'redirect', to: DESK_LOGIN_PATH };
}
