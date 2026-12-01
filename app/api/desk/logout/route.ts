import { NextResponse } from 'next/server';
import { clearStaffSession } from '@/server/auth/staff-session';

export const dynamic = 'force-dynamic';

export async function POST() {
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
