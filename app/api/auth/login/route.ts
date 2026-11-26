import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ONBOARDING_COOKIE, setMemberSession } from '@/server/auth/session';
import { authenticateMember } from '@/server/membership/member';
import { formatZodError, loginSchema } from '@/server/validation/schemas';
import { RATE_LIMITS, withRateLimit } from '@/server/http/rate-limit';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

/**
 * FR-6, FR-7. A member signs in with the email address recorded for her and
 * her four digit PIN. Zod trims and lowercases the address before the lookup,
 * the PIN is checked with Argon2id, and the email must be verified before a
 * session is issued. Nothing is issued on any failure: there is no fallback
 * member and no fabricated session.
 */
async function handlePost(req: NextRequest) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { email, pin, deviceId } = parsed.data;

    const result = await authenticateMember({ email, pin });

    if (!result.ok) {
      if (result.reason === 'unverified') {
        return NextResponse.json(
          {
            error:
              'Verify your email address before signing in. Ask the front desk for help.',
          },
          { status: 403 }
        );
      }
      if (result.reason === 'locked') {
        return NextResponse.json(
          {
            error:
              'Too many wrong PIN entries. Try again in fifteen minutes or ask the front desk.',
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: 'That email address and PIN do not match our records.' },
        { status: 401 }
      );
    }

    const boundDeviceId =
      typeof deviceId === 'string' && deviceId.trim()
        ? deviceId.trim()
        : `dev_${crypto.randomBytes(12).toString('hex')}`;

    // setMemberSession revokes any session the member already holds and mints
    // a new random token, so every sign in gets a fresh session.
    await setMemberSession({ memberId: result.member.id, deviceId: boundDeviceId });

    // Existing logins must never see the /onboarding page.
    const cookieStore = await cookies();
    cookieStore.delete(ONBOARDING_COOKIE);

    return NextResponse.json({
      success: true,
      member: {
        id: result.member.id,
        memberNumber: result.member.memberNumber,
        name: result.member.fullName,
        email: result.member.email ?? null,
        effectiveTier: result.member.effectiveTier,
        membershipStatus: result.member.membershipStatus,
      },
    });
  } catch (err) {
    console.error('[api/auth/login] sign in failed:', err);
    return NextResponse.json(
      { error: 'An unexpected error occurred during sign in.' },
      { status: 500 }
    );
  }
}

export const POST = withRateLimit([RATE_LIMITS.shared, RATE_LIMITS.login], handlePost);
