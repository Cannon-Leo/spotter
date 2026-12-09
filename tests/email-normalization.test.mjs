import test from 'node:test';
import assert from 'node:assert/strict';

import { formatEmailInput } from '../app/auth/view.ts';
import { loginSchema } from '../src/server/validation/schemas.ts';

test('formatEmailInput normalizes mixed-case and uppercase emails to lowercase', () => {
  // Uppercase domain and local part
  assert.equal(formatEmailInput('CHIOMA@GMAIL.COM'), 'chioma@gmail.com');

  // Mixed case with spaces
  assert.equal(formatEmailInput(' Chioma.Okonkwo@SpotterGym.COM '), 'chioma.okonkwo@spottergym.com');

  // Mobile keyboard initial caps
  assert.equal(formatEmailInput('John.Doe@Example.com'), 'john.doe@example.com');

  // All whitespace stripped
  assert.equal(formatEmailInput(' user @ domain . com '), 'user@domain.com');
});

test('server-side loginSchema trims and lowercases the email before lookup', () => {
  const result = loginSchema.safeParse({
    email: '  Chioma.Okonkwo@SpotterGym.COM  ',
    pin: '1234',
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, 'chioma.okonkwo@spottergym.com');
  }
});
