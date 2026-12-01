import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getStaffSession } from '@/server/auth/staff-session';
import DeskLoginForm from './desk-login-form';
import styles from '../desk.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Staff Sign In | Spotter Desk',
  description: 'Protected front desk sign in for Spotter staff.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DeskLoginPage() {
  const staff = await getStaffSession();
  if (staff) {
    redirect('/desk');
  }

  return (
    <main className={styles.deskRoot}>
      <div className={styles.loginContainer}>
        <DeskLoginForm />
      </div>
    </main>
  );
}
