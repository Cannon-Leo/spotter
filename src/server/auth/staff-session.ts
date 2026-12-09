import { cookies } from 'next/headers';
import crypto from 'crypto';
import { prisma } from '../db/client';
import { STAFF_SESSION_COOKIE } from './staff-guard';

/**
 * Isolated staff session handling (PRD 6.8, 6.9, 8.3).
 *
 * INVARIANTS
 * - Uses its own cookie (`spotter_staff_session`) and table (`StaffSession`).
 * - Never shares a cookie name, table, or helper with `src/server/auth/session.ts`.
 * - Only active staff with role DESK or OWNER can hold a valid desk session.
 */
export { STAFF_SESSION_COOKIE };

export type DeskStaffRole = 'DESK' | 'OWNER';

export interface StaffSessionData {
  staffId: string;
  gymId: string;
  name: string;
  role: DeskStaffRole;
  gymName: string;
  createdAt: number;
  lastActiveAt: number;
}

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const TWELVE_HOURS_SECONDS = 12 * 60 * 60;
const TOKEN_BYTES = 32;

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      'SESSION_SECRET is missing or shorter than 32 characters. Refusing to sign staff sessions.'
    );
  }
  return secret.trim();
}

function signPayload(payload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`staff:${payload}`)
    .digest('base64url');
}

function serializeToken(token: string): string {
  const payload = Buffer.from(token, 'utf8').toString('base64url');
  return `${payload}.${signPayload(payload)}`;
}

function deserializeToken(value: string): string | null {
  try {
    const parts = value.split('.');
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;
    const expected = signPayload(payload);
    const given = Buffer.from(signature, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');

    if (given.length !== expectedBuffer.length) return null;
    if (!crypto.timingSafeEqual(given, expectedBuffer)) return null;

    return Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(`staff:${token}`).digest('hex');
}

export function isDeskAuthorizedRole(role: string): role is DeskStaffRole {
  return role === 'DESK' || role === 'OWNER';
}

async function writeStaffCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(STAFF_SESSION_COOKIE, serializeToken(token), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: TWELVE_HOURS_SECONDS,
  });
}

/**
 * Revokes any prior active StaffSession for this staff member and issues a fresh
 * opaque session token stored only as a SHA-256 hash.
 */
export async function setStaffSession(staffId: string): Promise<void> {
  const now = new Date();

  await prisma.staffSession.updateMany({
    where: { staffId, revokedAt: null },
    data: { revokedAt: now },
  });

  const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');

  await prisma.staffSession.create({
    data: {
      staffId,
      tokenHash: hashToken(token),
      lastSeenAt: now,
    },
  });

  await writeStaffCookie(token);
}

/**
 * Reads and verifies the staff session cookie.
 * Returns null if unauthenticated, revoked, expired, inactive, or lacking DESK/OWNER role.
 */
export async function getStaffSession(): Promise<StaffSessionData | null> {
  const store = await cookies();
  const cookieValue = store.get(STAFF_SESSION_COOKIE)?.value;
  if (!cookieValue) return null;

  const token = deserializeToken(cookieValue);
  if (!token) return null;

  const row = await prisma.staffSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      staff: {
        include: { gym: { select: { name: true } } },
      },
    },
  });

  if (!row || row.revokedAt) return null;
  if (!row.staff.active || !isDeskAuthorizedRole(row.staff.role)) return null;

  const now = Date.now();
  if (now - row.lastSeenAt.getTime() > TWELVE_HOURS_MS) return null;

  await prisma.staffSession.update({
    where: { id: row.id },
    data: { lastSeenAt: new Date(now) },
  });

  try {
    await writeStaffCookie(token);
  } catch {
    // cookies() is read-only inside Server Component renders.
  }

  return {
    staffId: row.staff.id,
    gymId: row.staff.gymId,
    name: row.staff.name,
    role: row.staff.role,
    gymName: row.staff.gym.name,
    createdAt: row.createdAt.getTime(),
    lastActiveAt: now,
  };
}

/** Revokes the current staff session in the database and deletes the cookie. */
export async function clearStaffSession(): Promise<void> {
  const store = await cookies();
  const cookieValue = store.get(STAFF_SESSION_COOKIE)?.value;

  if (cookieValue) {
    const token = deserializeToken(cookieValue);
    if (token) {
      await prisma.staffSession.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }

  store.delete(STAFF_SESSION_COOKIE);
}
