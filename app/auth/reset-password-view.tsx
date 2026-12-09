'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import styles from '../auth.module.css';
import SpotterLogo from '../spotter-logo';
import { formatEmailInput } from './view';

interface ResetPasswordViewProps {
  /** Carried from the login field when she clicks "Forgot PIN?". */
  initialEmail?: string;
}

export default function ResetPasswordView({ initialEmail = '' }: ResetPasswordViewProps) {
  const [email, setEmail] = useState(initialEmail);

  // The front desk needs the account's email in the message. The reset itself
  // only happens after they verify her identity, as the steps below explain.
  const normalizedEmail = formatEmailInput(email).trim();
  const message = normalizedEmail
    ? `Hello Front Desk, I need a PIN reset code for my Spotter account. Email: ${normalizedEmail}`
    : 'Hello Front Desk, I need a PIN reset code for my Spotter account';
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <div className={styles.authCard}>
      <div className={styles.cardHeader}>
        <div className={styles.logoRow}>
          <SpotterLogo size={32} />
          <span className={styles.brandTitle}>Spotter</span>
        </div>
        <h1 className={styles.cardTitle}>Reset Your 4-Digit Security PIN</h1>
        <p className={styles.cardSubtitle}>
          Spotter hashes your security PIN using Argon2id cryptographic encryption. For your protection, old PINs cannot be recovered or read by anyone.
        </p>
      </div>

      <div className={styles.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className={styles.formGroup}>
          <label htmlFor="resetEmail" className={styles.formLabel}>
            Email Address
          </label>
          <input
            id="resetEmail"
            name="email"
            type="email"
            placeholder="chioma@example.com"
            value={email}
            onChange={(event) => setEmail(formatEmailInput(event.target.value))}
            onBlur={() => setEmail((value) => formatEmailInput(value).trim())}
            className={styles.formInput}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
          />
          <span className={styles.fieldHint}>
            {initialEmail
              ? 'Filled in from your login. Change it if it is not the address on your account.'
              : 'Use the address on your Spotter account so the front desk can find you.'}
          </span>
        </div>

        <div
          style={{
            backgroundColor: 'var(--color-surface-container-low)',
            border: '1px solid var(--color-outline-variant)',
            borderLeft: '3px solid var(--color-secondary)',
            borderRadius: 'var(--radius-sm)',
            padding: 'var(--space-4)',
            fontSize: 'var(--typography-body-small-font-size)',
            lineHeight: 1.6,
            color: 'var(--color-on-background)',
          }}
        >
          <strong style={{ color: 'var(--color-secondary)' }}>How PIN Resets Work:</strong>
          <ol style={{ margin: '0.5rem 0 0 0', paddingLeft: '1.25rem' }}>
            <li>Contact the front desk officer on duty either in person or via WhatsApp.</li>
            <li>The officer will issue a secure one-time activation code to your registered WhatsApp number.</li>
            <li>Enter the activation code on the activation screen to set a new 4-digit PIN.</li>
          </ol>
        </div>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.submitBtn}
          style={{
            textAlign: 'center',
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
          }}
        >
          Request Reset Code on WhatsApp &rarr;
        </a>

        <div style={{ textAlign: 'center' }}>
          <Link
            href="/auth?view=create-account"
            className={styles.footerLink}
            style={{ fontWeight: 600, fontSize: 'var(--typography-body-medium-font-size)' }}
          >
            Already have an activation code? Enter it here &rarr;
          </Link>
        </div>
      </div>

      {/* Footer bar */}
      <div className={styles.cardFooter}>
        Remembered your PIN?{' '}
        <Link href="/auth?view=login" className={styles.footerLink}>
          Log in to your account
        </Link>
      </div>
    </div>
  );
}
