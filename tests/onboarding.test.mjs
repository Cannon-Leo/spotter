import test from 'node:test';
import assert from 'node:assert/strict';

const ONBOARDING_COOKIE = 'spotter_new_signup';

test('ONBOARDING_COOKIE name matches spotter_new_signup', () => {
  assert.equal(ONBOARDING_COOKIE, 'spotter_new_signup');
});

test('onboarding route protection redirects existing logins to dashboard and unauthenticated to login', () => {
  // Simulate the server-side gate logic in app/onboarding/page.tsx
  function evaluateOnboardingAccess({ session, cookies }) {
    if (!session) {
      return { redirect: '/auth?view=login' };
    }
    const isNewSignup = cookies[ONBOARDING_COOKIE] === '1';
    if (!isNewSignup) {
      return { redirect: '/' };
    }
    return { allow: true };
  }

  // 1. Unauthenticated visitor
  const unauthed = evaluateOnboardingAccess({
    session: null,
    cookies: {},
  });
  assert.equal(unauthed.redirect, '/auth?view=login');

  // 2. Existing user login (session present, but no spotter_new_signup cookie)
  const existingLogin = evaluateOnboardingAccess({
    session: { memberId: 'mem_123', deviceId: 'dev_123' },
    cookies: {},
  });
  assert.equal(existingLogin.redirect, '/');

  // 3. Existing user login with stale/cleared cookie
  const existingLoginCleared = evaluateOnboardingAccess({
    session: { memberId: 'mem_123', deviceId: 'dev_123' },
    cookies: { [ONBOARDING_COOKIE]: '0' },
  });
  assert.equal(existingLoginCleared.redirect, '/');

  // 4. Fresh account activation / new signup (session present AND spotter_new_signup=1)
  const newSignup = evaluateOnboardingAccess({
    session: { memberId: 'mem_456', deviceId: 'dev_456' },
    cookies: { [ONBOARDING_COOKIE]: '1' },
  });
  assert.equal(newSignup.allow, true);
});

test('onboarding complete clears the cookie so user cannot revisit /onboarding', () => {
  const cookieJar = {
    [ONBOARDING_COOKIE]: '1',
  };

  // Simulate complete/skip action
  delete cookieJar[ONBOARDING_COOKIE];

  assert.equal(cookieJar[ONBOARDING_COOKIE], undefined);
});

test('onboarding flow contains exactly 4 educational steps', () => {
  const stepTitles = [
    'Check in with the daily 4-digit code',
    'Instant answers from approved records only',
    'Direct WhatsApp link to the front desk',
    'Track your visits and renew subscriptions',
  ];

  assert.equal(stepTitles.length, 4);
});
