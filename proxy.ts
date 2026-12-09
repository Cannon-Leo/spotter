import { NextResponse, type NextRequest } from 'next/server';
import {
  DESK_LOGIN_PATH,
  STAFF_SESSION_COOKIE,
  decideDeskAccess,
} from '@/server/auth/staff-guard';

/**
 * Separate proxy guard for the receptionist screens (PRD 6.8, 8.3).
 *
 * The member app has no middleware; this file matches only `/desk` and
 * `/api/desk`, so a staff cookie can never be mistaken for a member session or
 * the reverse. The real authorization check still runs inside the page and
 * route handlers via `getStaffSession()`; this guard is the early, cheap layer.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const decision = decideDeskAccess(
    pathname,
    request.cookies.has(STAFF_SESSION_COOKIE)
  );

  if (decision.action === 'unauthorized') {
    return harden(
      NextResponse.json(
        { error: 'Staff authentication required.' },
        { status: 401 }
      )
    );
  }

  if (decision.action === 'redirect') {
    return harden(
      NextResponse.redirect(new URL(decision.to, request.url))
    );
  }

  return harden(NextResponse.next());
}

/**
 * These responses carry activation codes and member details. Keep them out of
 * shared caches and out of framing, and stop browsers leaking the desk URL.
 */
function harden(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

export const config = {
  matcher: ['/desk/:path*', '/api/desk/:path*'],
};
