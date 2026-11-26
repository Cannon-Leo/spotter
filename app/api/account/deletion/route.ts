import { NextRequest, NextResponse } from 'next/server';
import { getMemberSession } from '@/server/auth/session';
import {
  cancelMemberDeletion,
  requestMemberDeletion,
} from '@/server/membership/member';
import {
  accountDeletionSchema,
  formatZodError,
} from '@/server/validation/schemas';
import { RATE_LIMITS, withRateLimit } from '@/server/http/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Schedules the signed in member's own account for deletion. The member ID is
 * taken only from the session; the body carries the PIN confirmation.
 */
async function handlePost(req: NextRequest) {
  try {
    const session = await getMemberSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Sign in again to delete your account.' },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Send your PIN as JSON.' }, { status: 400 });
    }

    const parsed = accountDeletionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const result = await requestMemberDeletion(session.memberId, parsed.data.pin);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      success: true,
      deletionScheduledFor: result.scheduledFor.toISOString(),
    });
  } catch (err) {
    console.error('[api/account/deletion] request failed:', err);
    return NextResponse.json(
      { error: 'We could not schedule the deletion just now. Try again.' },
      { status: 500 }
    );
  }
}

/** Cancels a pending deletion while the grace period is still running. */
async function handleDelete() {
  try {
    const session = await getMemberSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Sign in again to cancel the deletion.' },
        { status: 401 }
      );
    }

    const result = await cancelMemberDeletion(session.memberId);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ success: true, cancelled: result.cancelled });
  } catch (err) {
    console.error('[api/account/deletion] cancellation failed:', err);
    return NextResponse.json(
      { error: 'We could not cancel the deletion just now. Try again.' },
      { status: 500 }
    );
  }
}

export const POST = withRateLimit(
  [RATE_LIMITS.shared, RATE_LIMITS.accountDeletion],
  handlePost
);
export const DELETE = withRateLimit(
  [RATE_LIMITS.shared, RATE_LIMITS.accountDeletion],
  handleDelete
);
