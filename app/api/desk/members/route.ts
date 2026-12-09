import { NextRequest, NextResponse } from 'next/server';
import { getStaffSession } from '@/server/auth/staff-session';
import {
  createMemberWithCode,
  listRecentDeskMembers,
} from '@/server/staff/desk';
import {
  deskCreateMemberSchema,
  formatZodError,
} from '@/server/validation/schemas';
import { RATE_LIMITS, withRateLimit } from '@/server/http/rate-limit';
import { isSameOriginRequest } from '@/server/http/same-origin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json(
      { error: 'Staff authentication required.' },
      { status: 401 }
    );
  }

  try {
    const members = await listRecentDeskMembers(staff.gymId);
    return NextResponse.json({ members });
  } catch (err) {
    console.error('[api/desk/members] list failed:', err);
    return NextResponse.json(
      { error: 'Failed to load recent members.' },
      { status: 500 }
    );
  }
}

async function handlePost(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: 'Cross-site request rejected.' },
      { status: 403 }
    );
  }

  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json(
      { error: 'Staff authentication required.' },
      { status: 401 }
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

    const parsed = deskCreateMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const result = await createMemberWithCode(staff, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        member: result.member,
        memberNumber: result.member.memberNumber,
        activationCode: result.activationCode,
        expiresAt: result.expiresAt,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/desk/members] create failed:', err);
    return NextResponse.json(
      { error: 'Failed to generate member number.' },
      { status: 500 }
    );
  }
}

export const POST = withRateLimit(
  [RATE_LIMITS.shared, RATE_LIMITS.deskMembers],
  handlePost
);
