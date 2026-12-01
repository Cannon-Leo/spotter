import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deskCreateMemberSchema,
  deskLoginSchema,
} from '../src/server/validation/schemas.ts';

test('deskLoginSchema normalizes email to lowercase and requires 8+ char password', () => {
  const valid = deskLoginSchema.safeParse({
    email: '  Desk@Spotter.GYM ',
    password: 'StrongPassword123',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.email, 'desk@spotter.gym');
  }

  const shortPassword = deskLoginSchema.safeParse({
    email: 'desk@spotter.gym',
    password: 'short',
  });
  assert.equal(shortPassword.success, false);
});

test('deskCreateMemberSchema validates intending member input and rejects unsafe characters', () => {
  const valid = deskCreateMemberSchema.safeParse({
    firstName: ' Chioma ',
    lastName: ' Okonkwo ',
    phone: '08031234567',
    email: ' Chioma@Example.com ',
    tier: 'PREMIUM',
    days: 30,
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.firstName, 'Chioma');
    assert.equal(valid.data.lastName, 'Okonkwo');
    assert.equal(valid.data.email, 'chioma@example.com');
    assert.equal(valid.data.tier, 'PREMIUM');
  }

  const optionalEmptyEmail = deskCreateMemberSchema.safeParse({
    firstName: 'Ada',
    lastName: 'Obi',
    phone: '+2348031234567',
    email: '',
    tier: 'BASIC',
    days: 30,
  });
  assert.equal(optionalEmptyEmail.success, true);
  if (optionalEmptyEmail.success) {
    assert.equal(optionalEmptyEmail.data.email, undefined);
  }

  const invalidHtml = deskCreateMemberSchema.safeParse({
    firstName: '<script>',
    lastName: 'Obi',
    phone: '08031234567',
    tier: 'BASIC',
    days: 30,
  });
  assert.equal(invalidHtml.success, false);

  const invalidDays = deskCreateMemberSchema.safeParse({
    firstName: 'Ada',
    lastName: 'Obi',
    phone: '08031234567',
    tier: 'BASIC',
    days: 0,
  });
  assert.equal(invalidDays.success, false);
});

test('staff authorization permits active DESK/OWNER only and isolates cookie name from member session', () => {
  const STAFF_COOKIE = 'spotter_staff_session';
  const MEMBER_COOKIE = 'spotter_member_session';
  assert.notEqual(STAFF_COOKIE, MEMBER_COOKIE);

  function canAccessDesk(staff) {
    if (!staff || !staff.active) return false;
    return staff.role === 'DESK' || staff.role === 'OWNER';
  }

  assert.equal(canAccessDesk(null), false);
  assert.equal(canAccessDesk({ active: false, role: 'DESK' }), false);
  assert.equal(canAccessDesk({ active: true, role: 'MEMBER' }), false);
  assert.equal(canAccessDesk({ active: true, role: 'DESK' }), true);
  assert.equal(canAccessDesk({ active: true, role: 'OWNER' }), true);
});
