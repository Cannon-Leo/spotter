'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from '../desk.module.css';

export default function DeskLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Enter both your staff email and password.');
      return;
    }

    setPending(true);
    try {
      const res = await fetch('/api/desk/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.');
        return;
      }

      router.push('/desk');
      router.refresh();
    } catch {
      setError('Network error while signing in. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={styles.card}>
      <div className={styles.brandGroup}>
        <Link href="/" className={styles.brandLink} aria-label="Spotter home">
          <span className={styles.brandBadge}>SPOTTER DESK</span>
        </Link>
        <span className={styles.rolePill}>Staff Only</span>
      </div>

      <div>
        <h1 className={styles.cardTitle}>Receptionist Sign In</h1>
        <p className={styles.cardSubtitle}>
          Sign in with your active front desk credentials to register intending members and
          issue member numbers.
        </p>
      </div>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <div className={styles.formGroup}>
          <label htmlFor="deskEmail" className={styles.formLabel}>
            Staff Email
          </label>
          <input
            id="deskEmail"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value.toLowerCase())}
            placeholder="desk@spotter.gym"
            className={styles.formInput}
            autoComplete="email"
            required
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="deskPassword" className={styles.formLabel}>
            Password
          </label>
          <input
            id="deskPassword"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={styles.formInput}
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" disabled={pending} className={styles.submitBtn}>
          {pending ? 'Signing in...' : 'Sign In to Front Desk'}
        </button>
      </form>
    </section>
  );
}
