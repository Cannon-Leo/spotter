import test from 'node:test';
import assert from 'node:assert/strict';
import { accountDeletionSchema } from '../src/server/validation/schemas.ts';

test('accountDeletionSchema trims and accepts a valid 4-digit PIN', () => {
  const valid = accountDeletionSchema.safeParse({ pin: ' 4829 ' });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.pin, '4829');
  }
});

test('accountDeletionSchema rejects non-4-digit or empty PINs', () => {
  assert.equal(accountDeletionSchema.safeParse({ pin: '' }).success, false);
  assert.equal(accountDeletionSchema.safeParse({ pin: '123' }).success, false);
  assert.equal(accountDeletionSchema.safeParse({ pin: '12ab' }).success, false);
});

test('account deletion grace period decision allows cancellation before scheduled date and purges at or after', () => {
  function isDeletionDue(deletionScheduledFor, now = new Date()) {
    return (
      deletionScheduledFor !== null &&
      deletionScheduledFor !== undefined &&
      deletionScheduledFor.getTime() <= now.getTime()
    );
  }

  const now = new Date('2026-12-01T10:00:00Z');
  assert.equal(isDeletionDue(null, now), false);
  assert.equal(isDeletionDue(undefined, now), false);
  assert.equal(isDeletionDue(new Date('2026-12-01T10:00:01Z'), now), false);
  assert.equal(isDeletionDue(new Date('2026-12-01T10:00:00Z'), now), true);
  assert.equal(isDeletionDue(new Date('2026-11-30T23:59:59Z'), now), true);
});
