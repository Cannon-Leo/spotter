import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getStaffSession } from '@/server/auth/staff-session';
import { listRecentDeskMembers } from '@/server/staff/desk';
import DeskDashboard from './desk-dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Receptionist Dashboard | Spotter Desk',
  description: 'Protected receptionist dashboard to issue member numbers and activation codes.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DeskPage() {
  const staff = await getStaffSession();
  if (!staff) {
    redirect('/desk/login');
  }

  const initialMembers = await listRecentDeskMembers(staff.gymId);

  return (
    <DeskDashboard
      staffName={staff.name}
      staffRole={staff.role}
      gymName={staff.gymName}
      initialMembers={initialMembers}
    />
  );
}
