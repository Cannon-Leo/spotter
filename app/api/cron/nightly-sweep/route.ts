import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { purgeDueAccountDeletions } from '@/server/membership/member';

export const dynamic = 'force-dynamic';

/**
 * Vercel Cron calls this at 03:00 daily with `Authorization: Bearer $CRON_SECRET`.
 * Version one allows only two scheduled jobs (PRD 8.1), so account deletion is
 * part of the nightly sweep rather than a third job. The payment-abandonment
 * sweep and access-log assertion from the same PRD section belong here too as
 * they are built.
 */
function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 32) return false;

  const header = req.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const given = Buffer.from(header, 'utf8');
  const wanted = Buffer.from(expected, 'utf8');

  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const now = new Date();
  try {
    const result = await purgeDueAccountDeletions(now);
    return NextResponse.json({
      ok: true,
      ranAt: now.toISOString(),
      accountDeletions: result,
    });
  } catch (err) {
    console.error('[api/cron/nightly-sweep] failed:', err);
    return NextResponse.json(
      { error: 'Nightly sweep failed.' },
      { status: 500 }
    );
  }
}
