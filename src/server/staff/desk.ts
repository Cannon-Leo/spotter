import crypto from 'crypto';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import { prisma } from '../db/client';
import { hashActivationCode } from '../membership/member';
import { isDeskAuthorizedRole, type StaffSessionData } from '../auth/staff-session';
import type { DeskCreateMemberInput } from '../validation/schemas';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const CODE_LENGTH = 8;
const CODE_TTL_MS = 72 * 60 * 60 * 1000;
const GYM_ID = 'spotter-gym-main';

const ARGON_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export function hashStaffPassword(password: string): Promise<string> {
  return argonHash(password, ARGON_OPTIONS);
}

export function verifyStaffPassword(hash: string, password: string): Promise<boolean> {
  if (!hash.startsWith('$argon2')) return Promise.resolve(false);
  return argonVerify(hash, password, ARGON_OPTIONS);
}

export type StaffAuthResult =
  | { ok: true; staff: { id: string; name: string; role: 'DESK' | 'OWNER'; gymId: string } }
  | { ok: false; error: string };

/**
 * Authenticates an active DESK or OWNER staff member by email and password.
 * Never reveals whether an email exists or is inactive.
 */
export async function authenticateDeskStaff(params: {
  email: string;
  password: string;
}): Promise<StaffAuthResult> {
  const normalizedEmail = params.email.trim().toLowerCase();

  const staff = await prisma.staff.findFirst({
    where: {
      gymId: GYM_ID,
      email: normalizedEmail,
    },
  });

  if (!staff || !staff.active || !isDeskAuthorizedRole(staff.role)) {
    return { ok: false, error: 'Invalid staff credentials or inactive account.' };
  }

  const valid = await verifyStaffPassword(staff.passwordHash, params.password);
  if (!valid) {
    return { ok: false, error: 'Invalid staff credentials or inactive account.' };
  }

  return {
    ok: true,
    staff: {
      id: staff.id,
      name: staff.name,
      role: staff.role,
      gymId: staff.gymId,
    },
  };
}

function generateActivationCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

async function allocateUniqueMemberNumber(gymId: string): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = String(crypto.randomInt(100000, 1000000));
    const existing = await prisma.member.findUnique({
      where: { gymId_memberNumber: { gymId, memberNumber: candidate } },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error('Could not allocate a unique 6-digit member number.');
}

const MEMBER_NUMBER_RETRIES = 6;

/**
 * Two requests can pick the same random number between the uniqueness check
 * and the insert. The database constraint is the real guard; this lets the
 * create retry with a fresh number instead of surfacing a 500 to the desk.
 */
function isUniqueViolationOn(err: unknown, field: string): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const candidate = err as { code?: string; meta?: { target?: unknown } };
  if (candidate.code !== 'P2002') return false;

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    return target.some((part) => String(part).includes(field));
  }
  return typeof target === 'string' && target.includes(field);
}

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function addDaysUtc(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

export interface DeskMemberSummary {
  id: string;
  memberNumber: string;
  firstName: string;
  lastName: string;
  tier: 'BASIC' | 'PREMIUM';
  expiryDate: string;
  activated: boolean;
  createdAt: string;
}

export type CreateDeskMemberResult =
  | {
      ok: true;
      member: DeskMemberSummary;
      activationCode: string;
      expiresAt: string;
    }
  | {
      ok: false;
      status: 400 | 409;
      error: string;
    };

/**
 * Creates a new intending gym member record scoped to the authenticated staff's
 * gym, allocates a unique 6-digit member number, and issues a one-time 8-character
 * activation code (stored only as an HMAC-SHA256 hash, expiring in 72 hours).
 */
export async function createMemberWithCode(
  staff: StaffSessionData,
  input: DeskCreateMemberInput
): Promise<CreateDeskMemberResult> {
  if (input.email) {
    const existingByEmail = await prisma.member.findUnique({
      where: {
        gymId_email: {
          gymId: staff.gymId,
          email: input.email,
        },
      },
      select: { id: true },
    });
    if (existingByEmail) {
      return {
        ok: false,
        status: 409,
        error: 'A member with that email address already exists in this gym.',
      };
    }
  }

  const plainCode = generateActivationCode();
  const codeHash = hashActivationCode(plainCode);
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  const joinedAt = startOfTodayUtc();
  const expiryDate = addDaysUtc(joinedAt, input.days);

  let created:
    | {
        id: string;
        memberNumber: string;
        firstName: string;
        lastName: string;
        tier: 'BASIC' | 'PREMIUM';
        expiryDate: Date;
        activatedAt: Date | null;
        createdAt: Date;
      }
    | null = null;
  let lastAllocationError: unknown = null;

  for (let attempt = 0; attempt < MEMBER_NUMBER_RETRIES && !created; attempt += 1) {
    const memberNumber = await allocateUniqueMemberNumber(staff.gymId);

    try {
      created = await prisma.$transaction(async (tx) => {
        const member = await tx.member.create({
          data: {
            gymId: staff.gymId,
            memberNumber,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            email: input.email ?? null,
            tier: input.tier,
            joinedAt,
            expiryDate,
          },
          select: {
            id: true,
            memberNumber: true,
            firstName: true,
            lastName: true,
            tier: true,
            expiryDate: true,
            activatedAt: true,
            createdAt: true,
          },
        });

        await tx.activationCode.create({
          data: {
            memberId: member.id,
            codeHash,
            issuedByStaffId: staff.staffId,
            remote: false,
            expiresAt,
          },
        });

        return member;
      });
    } catch (err) {
      if (isUniqueViolationOn(err, 'memberNumber')) {
        lastAllocationError = err;
        continue;
      }
      if (isUniqueViolationOn(err, 'email')) {
        return {
          ok: false,
          status: 409,
          error: 'A member with that email address already exists in this gym.',
        };
      }
      throw err;
    }
  }

  if (!created) {
    throw (
      lastAllocationError ??
      new Error('Could not allocate a unique 6-digit member number.')
    );
  }

  return {
    ok: true,
    member: {
      id: created.id,
      memberNumber: created.memberNumber,
      firstName: created.firstName,
      lastName: created.lastName,
      tier: created.tier,
      expiryDate: created.expiryDate.toISOString().slice(0, 10),
      activated: Boolean(created.activatedAt),
      createdAt: created.createdAt.toISOString(),
    },
    activationCode: plainCode,
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Lists recent members in the staff's gym.
 * Per auth-and-sessions rules, staff see attendance/tier/expiry metadata only —
 * never balance or payment history.
 */
export async function listRecentDeskMembers(gymId: string): Promise<DeskMemberSummary[]> {
  const rows = await prisma.member.findMany({
    where: {
      gymId,
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    take: 25,
    select: {
      id: true,
      memberNumber: true,
      firstName: true,
      lastName: true,
      tier: true,
      expiryDate: true,
      activatedAt: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    memberNumber: row.memberNumber,
    firstName: row.firstName,
    lastName: row.lastName,
    tier: row.tier,
    expiryDate: row.expiryDate.toISOString().slice(0, 10),
    activated: Boolean(row.activatedAt),
    createdAt: row.createdAt.toISOString(),
  }));
}
