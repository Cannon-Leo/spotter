'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DeskMemberSummary } from '@/server/staff/desk';
import styles from './desk.module.css';

interface DeskDashboardProps {
  staffName: string;
  staffRole: 'DESK' | 'OWNER';
  gymName: string;
  initialMembers: DeskMemberSummary[];
}

interface IssuedCredentials {
  memberNumber: string;
  activationCode: string;
  expiresAt: string;
  fullName: string;
}

export default function DeskDashboard({
  staffName,
  staffRole,
  gymName,
  initialMembers,
}: DeskDashboardProps) {
  const router = useRouter();
  const [members, setMembers] = useState<DeskMemberSummary[]>(initialMembers);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [tier, setTier] = useState<'BASIC' | 'PREMIUM'>('BASIC');
  const [days, setDays] = useState('30');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const [copiedField, setCopiedField] = useState<'memberNumber' | 'activationCode' | null>(null);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/desk/logout', { method: 'POST' });
    } finally {
      router.push('/desk/login');
      router.refresh();
    }
  }

  async function handleCopy(field: 'memberNumber' | 'activationCode', value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setIssued(null);

    const parsedDays = Number(days);
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setError('First name, last name, and phone number are required.');
      return;
    }
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
      setError('Duration must be a whole number between 1 and 3650 days.');
      return;
    }

    setPending(true);
    try {
      const res = await fetch('/api/desk/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          tier,
          days: parsedDays,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/desk/login');
          router.refresh();
          return;
        }
        setError(data.error || 'Could not generate member number.');
        return;
      }

      setIssued({
        memberNumber: data.memberNumber,
        activationCode: data.activationCode,
        expiresAt: data.expiresAt,
        fullName: `${data.member.firstName} ${data.member.lastName}`,
      });
      setMembers((prev) => [data.member, ...prev].slice(0, 25));

      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setTier('BASIC');
      setDays('30');
    } catch {
      setError('Network error while generating member number.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className={styles.deskRoot}>
      <div className={styles.deskContainer}>
        <header className={styles.topBar}>
          <div className={styles.brandGroup}>
            <span className={styles.brandBadge}>SPOTTER DESK</span>
            <span className={styles.rolePill}>
              {gymName} · {staffRole}
            </span>
          </div>

          <div className={styles.staffMeta}>
            <span>Signed in as {staffName}</span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={styles.logoutBtn}
            >
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </header>

        <div className={styles.gridLayout}>
          {/* Left: Generate Member Number & Activation Code */}
          <section className={styles.card}>
            <div>
              <h1 className={styles.cardTitle}>Register Intending Member</h1>
              <p className={styles.cardSubtitle}>
                Creates a member record scoped to {gymName}, assigns a unique 6-digit member
                number, and issues a one-time 8-character activation code.
              </p>
            </div>

            {error && (
              <div className={styles.errorBanner} role="alert">
                {error}
              </div>
            )}

            {issued && (
              <div className={styles.issuedBox} role="status" aria-live="polite">
                <p className={styles.issuedHeader}>
                  Issued for {issued.fullName}
                </p>

                <div className={styles.credentialRow}>
                  <div>
                    <div className={styles.credentialLabel}>Member Number</div>
                    <div className={styles.credentialValue}>{issued.memberNumber}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('memberNumber', issued.memberNumber)}
                    className={styles.copyBtn}
                  >
                    {copiedField === 'memberNumber' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className={styles.credentialRow}>
                  <div>
                    <div className={styles.credentialLabel}>One-Time Activation Code</div>
                    <div className={styles.credentialValue}>{issued.activationCode}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('activationCode', issued.activationCode)}
                    className={styles.copyBtn}
                  >
                    {copiedField === 'activationCode' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <p className={styles.securityNote}>
                  This activation code is shown once and stored only as a server hash. It
                  expires in 72 hours ({new Date(issued.expiresAt).toLocaleString()}).
                </p>
              </div>
            )}

            <form onSubmit={handleCreateMember} className={styles.form} noValidate>
              <div className={styles.twoCol}>
                <div className={styles.formGroup}>
                  <label htmlFor="memberFirstName" className={styles.formLabel}>
                    First Name
                  </label>
                  <input
                    id="memberFirstName"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Chioma"
                    className={styles.formInput}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="memberLastName" className={styles.formLabel}>
                    Last Name
                  </label>
                  <input
                    id="memberLastName"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Okonkwo"
                    className={styles.formInput}
                    required
                  />
                </div>
              </div>

              <div className={styles.twoCol}>
                <div className={styles.formGroup}>
                  <label htmlFor="memberPhone" className={styles.formLabel}>
                    Phone Number
                  </label>
                  <input
                    id="memberPhone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08031234567"
                    className={styles.formInput}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="memberEmail" className={styles.formLabel}>
                    Email (Optional)
                  </label>
                  <input
                    id="memberEmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value.toLowerCase())}
                    placeholder="chioma@example.com"
                    className={styles.formInput}
                  />
                </div>
              </div>

              <div className={styles.twoCol}>
                <div className={styles.formGroup}>
                  <label htmlFor="memberTier" className={styles.formLabel}>
                    Membership Tier
                  </label>
                  <select
                    id="memberTier"
                    value={tier}
                    onChange={(e) => setTier(e.target.value as 'BASIC' | 'PREMIUM')}
                    className={styles.formSelect}
                  >
                    <option value="BASIC">Basic</option>
                    <option value="PREMIUM">Premium</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="memberDays" className={styles.formLabel}>
                    Duration (Days)
                  </label>
                  <input
                    id="memberDays"
                    type="number"
                    min={1}
                    max={3650}
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    className={styles.formInput}
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={pending} className={styles.submitBtn}>
                {pending ? 'Generating...' : 'Generate Member Number & Code'}
              </button>
            </form>
          </section>

          {/* Right: Recent Registrations (Non-Financial Only) */}
          <section className={styles.card}>
            <div>
              <h2 className={styles.cardTitle}>Recent Registrations</h2>
              <p className={styles.cardSubtitle}>
                Displays member number, tier, expiry, and activation status only. Balances and
                payment history are hidden from staff accounts.
              </p>
            </div>

            {members.length === 0 ? (
              <p className={styles.cardSubtitle}>No members registered yet.</p>
            ) : (
              <div className={styles.memberList}>
                {members.map((m) => (
                  <div key={m.id} className={styles.memberRow}>
                    <div>
                      <div className={styles.memberName}>
                        {m.firstName} {m.lastName}
                      </div>
                      <div className={styles.memberMeta}>
                        <span className={styles.memberNumberTag}>#{m.memberNumber}</span> ·{' '}
                        {m.tier} · Expires {m.expiryDate}
                      </div>
                    </div>
                    <span className={styles.statusBadge}>
                      {m.activated ? 'Activated' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
