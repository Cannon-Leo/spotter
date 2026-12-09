import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMemberSession, ONBOARDING_COOKIE } from '@/server/auth/session';
import OnboardingView from './onboarding-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Welcome to Spotter | Platform Guide',
  description: 'Learn how to check in, find grounded gym answers, and manage your membership.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function OnboardingPage() {
  const session = await getMemberSession();
  if (!session) {
    redirect('/auth?view=login');
  }

  const cookieStore = await cookies();
  const isNewSignup = cookieStore.get(ONBOARDING_COOKIE)?.value === '1';

  // The /onboarding page must not be seen when an existing user logs in.
  // It is only accessible immediately after a new user creates/activates their account.
  if (!isNewSignup) {
    redirect('/');
  }

  return <OnboardingView />;
}
