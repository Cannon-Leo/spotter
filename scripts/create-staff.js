#!/usr/bin/env node
/**
 * Creates or updates an active DESK or OWNER staff account so they can sign in
 * at /desk/login. Passwords are hashed with Argon2id; nothing is stored in plain text.
 *
 *   node scripts/create-staff.js --name "Ada Desk" --email desk@spotter.gym --password "..." --phone 08030000000 --role DESK
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { hash } = require('@node-rs/argon2');

const prisma = new PrismaClient();
const GYM_ID = 'spotter-gym-main';

function loadEnv() {
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) args[key] = true;
    else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));

  const name = typeof args.name === 'string' ? args.name.trim() : '';
  const email = typeof args.email === 'string' ? args.email.trim().toLowerCase() : '';
  const password = typeof args.password === 'string' ? args.password : '';
  const phone = typeof args.phone === 'string' ? args.phone.trim() : '';
  const role = String(args.role || 'DESK').toUpperCase();

  if (!name) throw new Error('--name is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('--email must be a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('--password must be at least 8 characters.');
  }
  if (!phone) throw new Error('--phone is required.');
  if (!['DESK', 'OWNER'].includes(role)) {
    throw new Error('--role must be DESK or OWNER.');
  }

  await prisma.gym.upsert({
    where: { id: GYM_ID },
    update: {},
    create: {
      id: GYM_ID,
      name: 'Spotter Gym',
      timezone: 'Africa/Lagos',
      graceDays: 3,
      opensMinute: 360,
      closesMinute: 1320,
    },
  });

  const passwordHash = await hash(password, {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const staff = await prisma.staff.upsert({
    where: { gymId_email: { gymId: GYM_ID, email } },
    update: {
      name,
      role,
      whatsappNumber: phone,
      passwordHash,
      active: true,
    },
    create: {
      gymId: GYM_ID,
      name,
      email,
      emailVerifiedAt: new Date(),
      role,
      whatsappNumber: phone,
      passwordHash,
      active: true,
    },
    select: { id: true, name: true, email: true, role: true, active: true },
  });

  console.log('Staff account ready:', staff);
}

main()
  .catch((err) => {
    console.error(err.message || err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
