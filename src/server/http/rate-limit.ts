import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/server/db/client';

/**
 * IP rate limiting for the public forms.
 *
 * Fixed window, one counter per client address, policy and window. Fixed
 * windows are what nginx, express-rate-limit and most gateways use: cheap,
 * predictable, and a burst at a window boundary is an accepted trade.
 *
 * The counter key is an HMAC of the address, never the address itself, so the
 * table holds no raw IP. Rows are deleted once their window has passed.
 *
 * Headers follow the IETF RateLimit draft (`RateLimit-Limit`,
 * `RateLimit-Remaining`, `RateLimit-Reset`) and RFC 9110 (`Retry-After`).
 */

export interface RateLimitPolicy {
  /** Stable name included in the counter key. Never shown to the member. */
  readonly scope: string;
  /** Requests allowed per window. */
  readonly limit: number;
  /** Window length in milliseconds. */
  readonly windowMs: number;
}

/**
 * The four member forms plus one shared bucket. The shared bucket stops a
 * caller from spreading attempts across forms; the route bucket stops one
 * form from being hammered.
 */
export const RATE_LIMITS = {
  shared: { scope: 'form:shared', limit: 60, windowMs: 10 * 60_000 },
  login: { scope: 'auth:login', limit: 5, windowMs: 15 * 60_000 },
  activate: { scope: 'auth:activate', limit: 10, windowMs: 60 * 60_000 },
  profileName: { scope: 'profile:name', limit: 20, windowMs: 60 * 60_000 },
  avatarUpload: { scope: 'profile:avatar', limit: 30, windowMs: 60 * 60_000 },
  accountDeletion: { scope: 'account:deletion', limit: 5, windowMs: 15 * 60_000 },
  deskLogin: { scope: 'desk:login', limit: 5, windowMs: 15 * 60_000 },
  deskMembers: { scope: 'desk:members', limit: 30, windowMs: 60 * 60_000 },
} as const satisfies Record<string, RateLimitPolicy>;

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly resetAt: Date;
  /** Whole seconds until the window ends. Always at least one. */
  readonly retryAfterSeconds: number;
}

/**
 * The first address in `x-forwarded-for` is the client, as seen by the proxy
 * in front of the app (Vercel sets this header and strips a client-supplied
 * value). `x-real-ip` is the fallback for other proxies. Anything unparseable
 * shares one bucket rather than escaping the limit.
 */
export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    for (const part of forwarded.split(',')) {
      const candidate = normalizeIp(part);
      if (candidate) return candidate;
    }
  }

  const real = request.headers.get('x-real-ip');
  if (real) {
    const candidate = normalizeIp(real);
    if (candidate) return candidate;
  }

  return 'unknown';
}

function normalizeIp(raw: string): string {
  let value = raw.trim().toLowerCase();
  // Node reports IPv4 clients on a dual stack socket as ::ffff:a.b.c.d.
  if (value.startsWith('::ffff:') && isIP(value.slice(7)) === 4) {
    value = value.slice(7);
  }
  if (value.startsWith('[') && value.endsWith(']')) value = value.slice(1, -1);
  return isIP(value) ? value : '';
}

function counterKey(ip: string, policy: RateLimitPolicy, windowStart: number): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET is required to key rate limit counters.');
  }
  return createHmac('sha256', secret)
    .update(`${policy.scope}|${windowStart}|${ip}`)
    .digest('hex');
}

async function increment(key: string, windowStart: Date, expiresAt: Date): Promise<number> {
  try {
    const row = await prisma.rateLimitCounter.upsert({
      where: { key },
      create: { key, count: 1, windowStart, expiresAt },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    return row.count;
  } catch (err) {
    // Two first requests in the same window can race the insert. The loser
    // increments the row the winner created.
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002') {
      const row = await prisma.rateLimitCounter.update({
        where: { key },
        data: { count: { increment: 1 } },
        select: { count: true },
      });
      return row.count;
    }
    throw err;
  }
}

/**
 * Expired rows are worthless. Sweeping on roughly one request in fifty keeps
 * the table small without adding a query to every request. Failure to clean up
 * never fails the request that triggered it.
 */
async function sweepExpired(now: Date): Promise<void> {
  if (Math.random() >= 0.02) return;
  try {
    await prisma.rateLimitCounter.deleteMany({ where: { expiresAt: { lt: now } } });
  } catch (err) {
    console.error('[rate-limit] expired row sweep failed:', err instanceof Error ? err.message : String(err));
  }
}

/**
 * Counts this request against every policy and returns the most restrictive
 * remaining allowance. A request over the shared cap is rejected before it is
 * counted against its route, which is why the shared policy goes first.
 */
export async function checkRateLimit(
  request: NextRequest,
  policies: readonly RateLimitPolicy[]
): Promise<RateLimitResult> {
  const ip = getClientIp(request);
  const now = Date.now();
  let tightest: RateLimitResult | undefined;

  for (const policy of policies) {
    const windowStart = Math.floor(now / policy.windowMs) * policy.windowMs;
    const resetMs = windowStart + policy.windowMs;
    const key = counterKey(ip, policy, windowStart);
    const count = await increment(key, new Date(windowStart), new Date(resetMs));

    const result: RateLimitResult = {
      allowed: count <= policy.limit,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - count),
      resetAt: new Date(resetMs),
      retryAfterSeconds: Math.max(1, Math.ceil((resetMs - now) / 1000)),
    };

    if (!result.allowed) return result;
    if (!tightest || result.remaining < tightest.remaining) tightest = result;
  }

  void sweepExpired(new Date(now));
  return tightest!;
}

function headersFor(result: RateLimitResult): Record<string, string> {
  return {
    'RateLimit-Limit': String(result.limit),
    'RateLimit-Remaining': String(result.remaining),
    'RateLimit-Reset': String(result.retryAfterSeconds),
    'Cache-Control': 'no-store',
  };
}

function describeWait(seconds: number): string {
  if (seconds <= 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

export function tooManyRequests(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: `Too many attempts. Try again in ${describeWait(result.retryAfterSeconds)}.` },
    {
      status: 429,
      headers: {
        ...headersFor(result),
        'Retry-After': String(result.retryAfterSeconds),
      },
    }
  );
}

type FormHandler = (request: NextRequest) => Promise<NextResponse> | NextResponse;

/**
 * Wraps one form route handler. The limiter runs before the handler touches
 * the body, the session or the database, so a blocked caller costs one counter
 * write and nothing else.
 */
export function withRateLimit(
  policies: readonly RateLimitPolicy[],
  handler: FormHandler
): (request: NextRequest) => Promise<NextResponse> {
  return async (request) => {
    let result: RateLimitResult;
    try {
      result = await checkRateLimit(request, policies);
    } catch (err) {
      // Failing closed is deliberate: the limiter protects credentials, and
      // every form behind it needs the database anyway.
      console.error('[rate-limit] check failed:', err instanceof Error ? err.message : String(err));
      return NextResponse.json(
        { error: 'The service is busy. Try again shortly.' },
        { status: 503 }
      );
    }

    if (!result.allowed) return tooManyRequests(result);

    const response = await handler(request);
    for (const [name, value] of Object.entries(headersFor(result))) {
      response.headers.set(name, value);
    }
    return response;
  };
}
