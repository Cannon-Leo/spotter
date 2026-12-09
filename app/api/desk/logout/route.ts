import { NextResponse, type NextRequest } from 'next/server';
import { clearStaffSession } from '@/server/auth/staff-session';
import { isSameOriginRequest } from '@/server/http/same-origin';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: 'Cross-site request rejected.' },
      { status: 403 }
    );
  }

  try {
    await clearStaffSession();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[api/desk/logout] sign out failed:', err);
    return NextResponse.json(
      { error: 'Could not sign out cleanly.' },
      { status: 500 }
    );
  }
}
