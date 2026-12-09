import { NextRequest, NextResponse } from 'next/server';
import { setStaffSession } from '@/server/auth/staff-session';
import { authenticateDeskStaff } from '@/server/staff/desk';
import { deskLoginSchema, formatZodError } from '@/server/validation/schemas';
import { RATE_LIMITS, withRateLimit } from '@/server/http/rate-limit';
import { isSameOriginRequest } from '@/server/http/same-origin';

export const dynamic = 'force-dynamic';

async function handlePost(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: 'Cross-site request rejected.' },
      { status: 403 }
    );
  }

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

    const parsed = deskLoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const result = await authenticateDeskStaff(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    await setStaffSession(result.staff.id);

    return NextResponse.json({
      success: true,
      staff: {
        id: result.staff.id,
        name: result.staff.name,
        role: result.staff.role,
      },
    });
  } catch (err) {
    console.error('[api/desk/login] sign in failed:', err);
    return NextResponse.json(
      { error: 'An unexpected error occurred during staff sign in.' },
      { status: 500 }
    );
  }
}

export const POST = withRateLimit(
  [RATE_LIMITS.shared, RATE_LIMITS.deskLogin],
  handlePost
);
