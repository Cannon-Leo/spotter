'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from '../auth.module.css';
import { formatEmailInput, formatPinInput, getOrCreateDeviceId } from './view';
import { useLoginMutation } from './state';

function CautionIcon() {
  return (
    <svg
      className={styles.fieldErrorIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

const PIN_PATTERN = /^\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState({ email: false, pin: false });
  const loginMutation = useLoginMutation();

  const emailRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  const emailEmpty = touched.email && !email.trim();
  const emailInvalid =
    touched.email && Boolean(email.trim()) && !EMAIL_PATTERN.test(email.trim());
  const pinEmpty = touched.pin && !pin.trim();
  const pinInvalid = touched.pin && Boolean(pin.trim()) && !PIN_PATTERN.test(pin.trim());

  // Carry whatever she typed into the reset form, so she never retypes it.
  const typedEmail = email.trim().toLowerCase();
  const forgotPinHref = typedEmail
    ? `/auth?view=reset-password&email=${encodeURIComponent(typedEmail)}`
    : '/auth?view=reset-password';

  function markTouched(field: keyof typeof touched) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (loginMutation.isPending) return;
    setError('');

    const normalizedEmail = formatEmailInput(email).trim().toLowerCase();
    if (!normalizedEmail) {
      setTouched((prev) => ({ ...prev, email: true }));
      emailRef.current?.focus();
      setError('Please enter your email address.');
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setTouched((prev) => ({ ...prev, email: true }));
      emailRef.current?.focus();
      setError('Please enter a valid email address.');
      return;
    }

    const trimmedPin = formatPinInput(pin);
    if (!PIN_PATTERN.test(trimmedPin)) {
      setTouched((prev) => ({ ...prev, pin: true }));
      pinRef.current?.focus();
      setError('Please enter your four digit PIN.');
      return;
    }

    try {
      await loginMutation.mutateAsync({
        email: normalizedEmail,
        pin: trimmedPin,
        deviceId: getOrCreateDeviceId(),
      });
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'An error occurred during sign in. Please try again.'
      );
    }
  }

  return (
    <div className={styles.authCard}>
      <div className={styles.cardBody}>
        <div className={styles.brandLogoBox} aria-label="Spotter Logo">
          SPOTTER
        </div>

        <div className={styles.cardHeader}>
          <h1 className={styles.cardTitle}>Member Log In</h1>
          <p className={styles.cardSubtitle}>
            Access your gym check-in code, attendance records, and balance.
          </p>
        </div>

        <div className={styles.divider} />

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="loginEmail" className={styles.formLabel}>
              Email Address
            </label>
            <input
              id="loginEmail"
              name="email"
              type="email"
              placeholder="chioma@example.com"
              value={email}
              onChange={(e) => {
                // Trim and lowercase as the member types, so the value sent to
                // the server is exactly the stored Member.email form.
                setEmail(formatEmailInput(e.target.value));
                if (error) setError('');
              }}
              onBlur={() => {
                setEmail((value) => formatEmailInput(value).trim().toLowerCase());
                markTouched('email');
              }}
              ref={emailRef}
              className={`${styles.formInput} ${emailEmpty || emailInvalid ? styles.inputInvalid : ''}`}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              autoFocus
              required
              aria-invalid={emailEmpty || emailInvalid}
              aria-describedby={
                emailEmpty
                  ? 'loginEmailError'
                  : emailInvalid
                    ? 'loginEmailFormatError'
                    : undefined
              }
            />
            {emailEmpty && (
              <span id="loginEmailError" className={styles.fieldError} role="alert">
                <CautionIcon /> This field must not be empty
              </span>
            )}
            {emailInvalid && (
              <span id="loginEmailFormatError" className={styles.fieldError} role="alert">
                <CautionIcon /> Enter a valid email address
              </span>
            )}
          </div>

          <div className={styles.formGroup}>
            <div className={styles.labelRow}>
              <label htmlFor="loginPin" className={styles.formLabel}>
                4-digit PIN
              </label>
              <Link href={forgotPinHref} className={styles.forgotLink}>
                Forgot PIN?
              </Link>
            </div>
            <div className={styles.passwordWrapper}>
              <input
                id="loginPin"
                name="pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                placeholder="Enter 4-digit PIN"
                value={pin}
                onChange={(e) => {
                  setPin(formatPinInput(e.target.value));
                  if (error) setError('');
                }}
                onBlur={() => {
                  setPin((p) => formatPinInput(p));
                  markTouched('pin');
                }}
                ref={pinRef}
                className={`${styles.passwordInput} ${pinEmpty || pinInvalid ? styles.inputInvalid : ''}`}
                autoComplete="current-password"
                required
                aria-invalid={pinEmpty || pinInvalid}
                aria-describedby={pinEmpty ? 'loginPinError' : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className={styles.showHideBtn}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? 'Hide' : 'Show'}
              </button>
            </div>
            {pinEmpty && (
              <span id="loginPinError" className={styles.fieldError} role="alert">
                <CautionIcon /> This field must not be empty
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className={styles.submitBtn}
          >
            {loginMutation.isPending ? 'Signing in...' : 'Log In'}
          </button>
        </form>
      </div>

      {/* Tinted Bottom Bar */}
      <div className={styles.cardFooter}>
        New to Spotter?{' '}
        <Link href="/auth?view=create-account" className={styles.footerLink}>
          Sign up for Spotter
        </Link>
      </div>
    </div>
  );
}
