import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ONBOARDING_COOKIE } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Clears the temporary signup cookie when the member finishes or skips onboarding.
 * After this is called, the member cannot access /onboarding again.
 */
export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(ONBOARDING_COOKIE);
  return NextResponse.json({ success: true });
}
