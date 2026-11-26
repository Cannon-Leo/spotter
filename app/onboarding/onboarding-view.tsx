'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import styles from './onboarding.module.css';

// GSAP has to claim its starting values before the browser paints, otherwise the
// scene flashes in its finished state and then jumps back to animate.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

type IllustrationType = 'checkin' | 'qa' | 'handoff' | 'records';

interface StepData {
  badge: string;
  title: string;
  description: string;
  features: string[];
  tag: string;
  tagIcon: IconName;
  illustration: IllustrationType;
}

export const ONBOARDING_STEPS: StepData[] = [
  {
    badge: 'Step 1 of 4 · Daily Check-In',
    title: 'Check in with the daily 4-digit code',
    description:
      'Spotter keeps track of your attendance with a physical code updated each morning at the gym.',
    features: [
      'Find the 4-digit code displayed at the front desk upon arrival.',
      'Enter the code into your dashboard while inside the building.',
      'Attendance logs directly to your member profile in real time.',
    ],
    tag: 'Inside Gym Only · Rotates Daily',
    tagIcon: 'map-pin',
    illustration: 'checkin',
  },
  {
    badge: 'Step 2 of 4 · Grounded Q&A',
    title: 'Instant answers from approved records only',
    description:
      'Ask any question about opening hours, gym guidelines, or equipment. Spotter never makes things up.',
    features: [
      'Every answer is grounded strictly in the gym’s approved cards.',
      'Responses reflect your effective membership tier automatically.',
      'Flag any unclear response with the built-in report control.',
    ],
    tag: 'Grounded Records Only',
    tagIcon: 'shield-check',
    illustration: 'qa',
  },
  {
    badge: 'Step 3 of 4 · Front Desk Handoff',
    title: 'Direct WhatsApp link to the front desk',
    description:
      'When a question requires human attention or is restricted by policy, Spotter connects you immediately.',
    features: [
      'Never-answer rules protect private medical questions and other members’ data.',
      'One tap opens WhatsApp directly to the named officer on duty.',
      'Your question is pre-typed and ready to send with zero delay.',
    ],
    tag: 'On-Duty Officer · WhatsApp Ready',
    tagIcon: 'send',
    illustration: 'handoff',
  },
  {
    badge: 'Step 4 of 4 · Records & Renewals',
    title: 'Track your visits and renew subscriptions',
    description:
      'View your attendance history, active tier, expiry date, and pay subscriptions without queuing.',
    features: [
      'Monitor total visits, remaining days, and membership status in real time.',
      'Renew or pay arrears securely online with instant automatic extension.',
      'No waiting for staff confirmation—your account updates the second payment settles.',
    ],
    tag: 'Attendance · Expiry · Instant Renewal',
    tagIcon: 'credit-card',
    illustration: 'records',
  },
];

/* ==============================================================================
 * Lucide icon geometry
 * Outline only. Paths are taken verbatim from lucide.dev so every illustration
 * and every UI glyph speaks the same visual language.
 * ============================================================================== */

type IconName =
  | 'arrow-up-right'
  | 'calendar-check'
  | 'check'
  | 'check-circle-2'
  | 'clock'
  | 'credit-card'
  | 'file-text'
  | 'list-checks'
  | 'map-pin'
  | 'message-circle-question'
  | 'search'
  | 'send'
  | 'shield-check'
  | 'smartphone'
  | 'sparkles'
  | 'trending-up'
  | 'user-check'
  | 'user-round'
  | 'zap';

const ICON_PATHS: Record<IconName, React.ReactNode> = {
  'arrow-up-right': (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
  'calendar-check': (
    <>
      <path d="M8 2v3" />
      <path d="M16 2v3" />
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <path d="m9 15 2 2 4-4" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  'check-circle-2': (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  'credit-card': (
    <>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
      <path d="M6 14h2" />
    </>
  ),
  'file-text': (
    <>
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  ),
  'list-checks': (
    <>
      <path d="M13 5h8" />
      <path d="M13 12h8" />
      <path d="M13 19h8" />
      <path d="m3 17 2 2 4-4" />
      <path d="m3 7 2 2 4-4" />
    </>
  ),
  'map-pin': (
    <>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  'message-circle-question': (
    <>
      <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />
      <path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5" />
      <path d="M12 17h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  send: (
    <>
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </>
  ),
  'shield-check': (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  smartphone: (
    <>
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </>
  ),
  'trending-up': (
    <>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </>
  ),
  'user-check': (
    <>
      <path d="m16 11 2 2 4-4" />
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
    </>
  ),
  'user-round': (
    <>
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </>
  ),
  zap: (
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  ),
};

/**
 * Places a Lucide glyph inside a scene. `size` is the rendered box in scene
 * units; the stroke is divided by the scale so every glyph keeps the same
 * optical weight as the structural line work around it.
 */
function Glyph({
  name,
  x,
  y,
  size = 24,
  weight = 1.9,
  className,
}: {
  name: IconName;
  x: number;
  y: number;
  size?: number;
  weight?: number;
  className?: string;
}) {
  const scale = size / 24;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      strokeWidth={weight / scale}
      className={className}
    >
      {ICON_PATHS[name]}
    </g>
  );
}

/* ==============================================================================
 * Scene 1 — Daily check-in
 * A code panel that types itself in, backed by the three facts that matter:
 * inside the building, rotates every morning, logs to the member's profile.
 * ============================================================================== */

const SLOT_X = [96, 130, 164, 198];
const CHECKIN_DIGITS = ['4', '8', '2', '9'];

function CheckinScene() {
  return (
    <g transform="translate(0 11)">
      <rect
        data-panel
        className={styles.scenePanel}
        x="86"
        y="14"
        width="148"
        height="88"
        rx="14"
      />

      {SLOT_X.map((x, i) => (
        <rect
          key={i}
          data-slot
          className={styles.sceneSlot}
          x={x}
          y="32"
          width="26"
          height="36"
          rx="7"
        />
      ))}

      {CHECKIN_DIGITS.map((digit, i) => (
        <text
          key={i}
          data-digit
          className={styles.sceneDigit}
          x={SLOT_X[i] + 13}
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {digit}
        </text>
      ))}

      {/* Accepted-check stamp on the panel corner. */}
      <g data-check>
        <circle className={styles.sceneBadgeHalo} cx="229" cy="17" r="15" />
        <circle className={styles.sceneBadgeOutline} cx="229" cy="17" r="11" />
        <Glyph
          name="check"
          x={222.4}
          y={10.7}
          size={13.2}
          weight={2.4}
          className={styles.sceneBadgeGlyph}
        />
      </g>

      {/* Inside the building. */}
      <g data-chip>
        <circle data-pulse className={styles.scenePulse} cx="80" cy="134" r="19" />
        <circle className={styles.sceneChip} cx="80" cy="134" r="19" />
        <Glyph name="map-pin" x={71} y={125} size={18} />
      </g>

      {/* Rotates every morning. */}
      <g data-chip>
        <circle className={styles.sceneChip} cx="160" cy="134" r="19" />
        <circle
          data-clockring
          className={styles.sceneClockRing}
          cx="160"
          cy="134"
          r="22"
          transform="rotate(-90 160 134)"
        />
        <Glyph name="clock" x={151} y={125} size={18} />
      </g>

      {/* Logged to the member profile. */}
      <g data-chip>
        <circle className={styles.sceneChip} cx="240" cy="134" r="19" />
        <Glyph name="list-checks" x={231} y={125} size={18} />
      </g>
    </g>
  );
}

/* ==============================================================================
 * Scene 2 — Grounded Q&A
 * Approved cards are scanned, a link carries the source to the answer bubble,
 * and a shield confirms the answer was grounded before it was shown.
 * ============================================================================== */

function QaScene() {
  return (
    <g transform="translate(0 17)">
      {/* Stack of approved cards, back to front. */}
      <g data-card>
        <rect className={styles.sceneCard} x="42" y="50" width="56" height="70" rx="9" />
      </g>
      <g data-card>
        <rect className={styles.sceneCard} x="34" y="42" width="56" height="70" rx="9" />
      </g>
      <g data-card>
        <rect className={styles.sceneCard} x="26" y="34" width="56" height="70" rx="9" />
        <Glyph name="file-text" x={32} y={40} size={16} />
        <rect className={styles.sceneLine} x="32" y="64" width="42" height="4" rx="2" />
        <rect className={styles.sceneLine} x="32" y="73" width="32" height="4" rx="2" />
        <rect className={styles.sceneLine} x="32" y="82" width="38" height="4" rx="2" />
      </g>

      {/* Grounding scan magnifying glass sweeping over the card lines. */}
      <g data-search-glass>
        <circle className={styles.sceneBadgeHalo} cx="60" cy="65" r="14" />
        <Glyph
          name="search"
          x={50}
          y={55}
          size={20}
          weight={2.2}
          className={styles.sceneHighlightGlyph}
        />
      </g>

      {/* Source link carrying the chunk to the answer. */}
      <path data-link className={styles.sceneDash} d="M 88 62 C 120 62 134 50 164 50" />
      <circle data-dot className={styles.sceneDot} cx="88" cy="62" r="3.5" />

      {/* Answer bubble with the report-ready result. */}
      <g data-bubble>
        <path className={styles.sceneCard} d="M 188 70 L 186 94 L 208 70 Z" />
        <rect className={styles.sceneCard} x="170" y="26" width="116" height="58" rx="16" />
        <Glyph name="message-circle-question" x={178} y={34} size={18} />
        <rect data-line className={styles.sceneLine} x="202" y="44" width="70" height="4" rx="2" />
        <rect data-line className={styles.sceneLine} x="202" y="55" width="52" height="4" rx="2" />
        <rect data-line className={styles.sceneLine} x="202" y="66" width="62" height="4" rx="2" />
      </g>

      {/* Grounding check passed - outline badge + sparkles. */}
      <g data-shield>
        <circle className={styles.sceneBadgeOutline} cx="276" cy="78" r="13" />
        <Glyph
          name="shield-check"
          x={268}
          y={70}
          size={16}
          weight={2.2}
          className={styles.sceneBadgeGlyph}
        />
        <g data-sparkle>
          <Glyph
            name="sparkles"
            x={286}
            y={60}
            size={12}
            weight={2}
            className={styles.sceneSparkle}
          />
        </g>
      </g>
    </g>
  );
}

/* ==============================================================================
 * Scene 3 — Front desk handoff
 * The member's question leaves the avatar, travels the handoff arc and lands
 * pre-typed on the on-duty officer's WhatsApp.
 * ============================================================================== */

function HandoffScene() {
  return (
    <g transform="translate(0 30)">
      <g data-avatar>
        <circle className={styles.sceneChip} cx="56" cy="70" r="27" />
        <Glyph name="user-round" x={43} y={57} size={26} />
      </g>

      <path data-arc className={styles.sceneDash} d="M 88 62 C 126 20 190 20 224 56" />

      <g data-send>
        <circle className={styles.sceneBadgeOutline} cx="88" cy="62" r="12" />
        <Glyph
          name="send"
          x={82}
          y={56}
          size={12}
          weight={2.2}
          className={styles.sceneBadgeGlyph}
        />
      </g>

      <g data-phone>
        <circle data-signal className={styles.scenePulse} cx="252" cy="56" r="32" />
        <Glyph name="smartphone" x={222} y={26} size={60} />
        <rect data-line className={styles.sceneLine} x="244" y="44" width="18" height="3" rx="1.5" />
        <rect data-line className={styles.sceneLine} x="244" y="51" width="14" height="3" rx="1.5" />
        <rect data-line className={styles.sceneLine} x="244" y="58" width="16" height="3" rx="1.5" />
      </g>

      {/* Named officer on duty. */}
      <g data-officer>
        <circle className={styles.sceneBadgeOutline} cx="272" cy="32" r="12" />
        <Glyph
          name="user-check"
          x={264}
          y={24}
          size={16}
          weight={2.2}
          className={styles.sceneBadgeGlyph}
        />
      </g>
    </g>
  );
}

/* ==============================================================================
 * Scene 4 — Records and renewals
 * Attendance ticks fill the calendar, the visit chart grows, and a payment
 * settles with an instant confirmed stamp.
 * ============================================================================== */

const CALENDAR_CELLS: Array<{ x: number; y: number; done: boolean }> = [
  { x: 40, y: 64, done: true },
  { x: 60, y: 64, done: false },
  { x: 80, y: 64, done: true },
  { x: 100, y: 64, done: false },
  { x: 40, y: 86, done: false },
  { x: 60, y: 86, done: true },
  { x: 80, y: 86, done: false },
  { x: 100, y: 86, done: false },
];

const BAR_HEIGHTS = [26, 42, 32, 58];
const BAR_BASELINE = 106;

function RecordsScene() {
  return (
    <g>
      {/* Attendance calendar. */}
      <g data-calendar>
        <rect className={styles.sceneCard} x="26" y="24" width="88" height="82" rx="10" />
        <path className={styles.sceneLine} d="M 26 46 H 114" />
        <path data-hanger className={styles.sceneLine} d="M 48 14 V 32" />
        <path data-hanger className={styles.sceneLine} d="M 92 14 V 32" />
      </g>

      {CALENDAR_CELLS.filter((cell) => !cell.done).map((cell, i) => (
        <circle
          key={`day-${i}`}
          data-day
          className={styles.sceneDot}
          cx={cell.x}
          cy={cell.y}
          r="4"
        />
      ))}

      {CALENDAR_CELLS.filter((cell) => cell.done).map((cell, i) => (
        <g key={`done-${i}`} data-daycheck>
          <Glyph
            name="check"
            x={cell.x - 6}
            y={cell.y - 5.75}
            size={12}
            weight={2.6}
            className={styles.sceneDayCheck}
          />
        </g>
      ))}

      {/* Visits this period. */}
      <path className={styles.sceneLine} d="M 140 106 H 240" />
      {BAR_HEIGHTS.map((height, i) => (
        <rect
          key={i}
          data-bar
          className={styles.sceneBar}
          x={148 + i * 22}
          y={BAR_BASELINE - height}
          width="16"
          height={height}
          rx="3"
        />
      ))}
      <g data-trend>
        <Glyph
          name="trending-up"
          x={210}
          y={20}
          size={20}
          weight={2.2}
          className={styles.sceneTrend}
        />
      </g>

      {/* Renewal settles and extends the membership. */}
      <g data-strip>
        <rect className={styles.sceneCard} x="64" y="126" width="192" height="40" rx="12" />
        <Glyph name="credit-card" x={78} y={135} size={22} />
        <path className={styles.sceneDash} d="M 112 146 H 168" />
        <g data-zap>
          <Glyph name="zap" x={174} y={136} size={18} weight={2.2} className={styles.sceneTrend} />
        </g>
        <g data-paid>
          <circle className={styles.sceneBadgeOutline} cx="232" cy="146" r="12" />
          <Glyph
            name="check-circle-2"
            x={223}
            y={137}
            size={18}
            weight={2.4}
            className={styles.sceneBadgeGlyph}
          />
        </g>
      </g>
    </g>
  );
}

const SCENES: Record<IllustrationType, () => React.JSX.Element> = {
  checkin: CheckinScene,
  qa: QaScene,
  handoff: HandoffScene,
  records: RecordsScene,
};

/* ==============================================================================
 * GSAP motion
 * Every timeline is built inside gsap.matchMedia so the illustration is fully
 * drawn and static when the member has asked the OS to reduce motion.
 * ============================================================================== */

function pick(root: Element, selector: string): SVGElement[] {
  return Array.from(root.querySelectorAll<SVGElement>(selector));
}

function one<T extends SVGElement>(root: Element, selector: string): T | null {
  return root.querySelector<T>(selector);
}

function buildCheckin(root: Element) {
  const panel = one<SVGRectElement>(root, '[data-panel]');
  const slots = pick(root, '[data-slot]');
  const digits = pick(root, '[data-digit]');
  const chips = pick(root, '[data-chip]');
  const badge = one(root, '[data-check]');
  const pulse = one(root, '[data-pulse]');
  const clockRing = one<SVGCircleElement>(root, '[data-clockring]');

  gsap
    .timeline({ defaults: { ease: 'power2.out', transformOrigin: '50% 50%' } })
    .fromTo(panel, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.5 })
    .fromTo(chips, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.09 }, 0.2);

  // The code types itself in, is accepted, holds, then clears and repeats.
  gsap
    .timeline({
      repeat: -1,
      repeatDelay: 0.6,
      defaults: { ease: 'power2.out', transformOrigin: '50% 50%' },
    })
    .fromTo(slots, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.06 }, 0.15)
    .fromTo(
      digits,
      { opacity: 0, y: 10, scale: 0.55 },
      { opacity: 1, y: 0, scale: 1, duration: 0.34, stagger: 0.17, ease: 'back.out(2.4)' },
      0.3,
    )
    .fromTo(
      badge,
      { opacity: 0, scale: 0.35 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(3)' },
      1.05,
    )
    .to({}, { duration: 1.4 })
    .to(digits, { opacity: 0, y: -8, duration: 0.22, stagger: 0.05 })
    .to(badge, { opacity: 0, scale: 0.35, duration: 0.2 }, '<');

  if (pulse) {
    gsap.fromTo(
      pulse,
      { scale: 1, opacity: 0.5 },
      {
        scale: 1.55,
        opacity: 0,
        duration: 2,
        repeat: -1,
        ease: 'power1.out',
        transformOrigin: '50% 50%',
      },
    );
  }

  if (clockRing) {
    const circumference = 2 * Math.PI * 22;
    gsap.set(clockRing, { strokeDasharray: `${circumference * 0.3} ${circumference}` });
    gsap.fromTo(
      clockRing,
      { strokeDashoffset: 0 },
      { strokeDashoffset: -circumference, duration: 3.4, repeat: -1, ease: 'none' },
    );
  }
}

function buildQa(root: Element) {
  const cards = pick(root, '[data-card]');
  const searchGlass = one(root, '[data-search-glass]');
  const sparkle = one(root, '[data-sparkle]');
  const link = one<SVGPathElement>(root, '[data-link]');
  const dot = one(root, '[data-dot]');
  const bubble = one(root, '[data-bubble]');
  const lines = pick(root, '[data-line]');
  const shield = one(root, '[data-shield]');

  gsap
    .timeline({ defaults: { ease: 'power2.out', transformOrigin: '50% 50%' } })
    .fromTo(cards, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.09 })
    .fromTo(bubble, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.5 }, 0.2)
    .fromTo(link, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3)
    .fromTo(
      lines,
      { opacity: 0, scaleX: 0 },
      { opacity: 1, scaleX: 1, duration: 0.35, stagger: 0.12, transformOrigin: '0% 50%' },
      0.55,
    )
    .fromTo(
      shield,
      { opacity: 0, scale: 0.3 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(3)' },
      0.9,
    );

  if (searchGlass) {
    gsap.fromTo(
      searchGlass,
      { x: 0, y: 0, rotate: -4 },
      {
        x: 16,
        y: 14,
        rotate: 8,
        duration: 1.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        transformOrigin: '50% 50%',
      },
    );
  }

  if (sparkle) {
    gsap.fromTo(
      sparkle,
      { scale: 0.6, opacity: 0.3, rotate: 0 },
      {
        scale: 1.15,
        opacity: 1,
        rotate: 180,
        duration: 1.6,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        transformOrigin: '50% 50%',
      },
    );
  }

  if (dot) {
    // Sampled from the connector curve so the chunk visibly travels the link.
    gsap
      .timeline({ repeat: -1, repeatDelay: 1 })
      .fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0)
      .to(
        dot,
        {
          keyframes: [
            { x: 21, y: -2, duration: 0.4 },
            { x: 39, y: -6, duration: 0.4 },
            { x: 56, y: -10, duration: 0.4 },
            { x: 76, y: -12, duration: 0.4 },
          ],
          ease: 'sine.inOut',
        },
        0,
      )
      .to(dot, { opacity: 0, duration: 0.2 }, 1.4);
  }
}

function buildHandoff(root: Element) {
  const avatar = one(root, '[data-avatar]');
  const arc = one<SVGPathElement>(root, '[data-arc]');
  const send = one(root, '[data-send]');
  const phone = one(root, '[data-phone]');
  const signal = one(root, '[data-signal]');
  const lines = pick(root, '[data-line]');
  const officer = one(root, '[data-officer]');

  gsap
    .timeline({ defaults: { ease: 'power2.out', transformOrigin: '50% 50%' } })
    .fromTo(
      avatar,
      { opacity: 0, scale: 0.85 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' },
    )
    .fromTo(phone, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.5 }, 0.15)
    .fromTo(arc, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3)
    .fromTo(
      lines,
      { opacity: 0, scaleX: 0 },
      { opacity: 1, scaleX: 1, duration: 0.3, stagger: 0.1, transformOrigin: '0% 50%' },
      0.5,
    )
    .fromTo(
      officer,
      { opacity: 0, scale: 0.3 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(3)' },
      0.8,
    );

  if (signal) {
    gsap.fromTo(
      signal,
      { scale: 0.8, opacity: 0.6 },
      {
        scale: 1.45,
        opacity: 0,
        duration: 1.8,
        repeat: -1,
        ease: 'power1.out',
        transformOrigin: '50% 50%',
      },
    );
  }

  if (send) {
    // Sampled from the handoff arc: question leaves the member, lands on the desk.
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.8 })
      .fromTo(send, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.25 }, 0)
      .to(
        send,
        {
          keyframes: [
            { x: 32, y: -24, duration: 0.4 },
            { x: 70, y: -32, duration: 0.4 },
            { x: 106, y: -26, duration: 0.4 },
            { x: 136, y: -6, duration: 0.4 },
          ],
          ease: 'sine.inOut',
        },
        0,
      )
      .to(send, { opacity: 0, scale: 0.6, duration: 0.25 }, 1.55);
  }
}

function buildRecords(root: Element) {
  const calendar = one(root, '[data-calendar]');
  const hangers = pick(root, '[data-hanger]');
  const days = pick(root, '[data-day]');
  const dayChecks = pick(root, '[data-daycheck]');
  const bars = pick(root, '[data-bar]');
  const trend = one(root, '[data-trend]');
  const zap = one(root, '[data-zap]');
  const strip = one(root, '[data-strip]');
  const paid = one(root, '[data-paid]');

  gsap
    .timeline({ defaults: { ease: 'power2.out', transformOrigin: '50% 50%' } })
    .fromTo(
      calendar,
      { opacity: 0, scaleY: 0.9 },
      { opacity: 1, scaleY: 1, duration: 0.5, transformOrigin: '50% 0%' },
    )
    .fromTo(
      hangers,
      { opacity: 0, scaleY: 0 },
      { opacity: 1, scaleY: 1, duration: 0.3, stagger: 0.08, transformOrigin: '50% 100%' },
      0.15,
    )
    .fromTo(days, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.3, stagger: 0.05 }, 0.4)
    .fromTo(
      dayChecks,
      { opacity: 0, scale: 0.2 },
      { opacity: 1, scale: 1, duration: 0.4, stagger: 0.14, ease: 'back.out(3)' },
      0.6,
    )
    .fromTo(trend, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4 }, 1)
    .fromTo(strip, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, 0.7)
    .fromTo(
      paid,
      { opacity: 0, scale: 0.3 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(3)' },
      1.25,
    );

  if (trend) {
    gsap.fromTo(
      trend,
      { y: 0 },
      { y: -4, duration: 1.2, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    );
  }

  if (zap) {
    gsap.fromTo(
      zap,
      { opacity: 0.4, scale: 0.85 },
      {
        opacity: 1,
        scale: 1.15,
        duration: 0.7,
        repeat: -1,
        yoyo: true,
        ease: 'power2.inOut',
        transformOrigin: '50% 50%',
      },
    );
  }

  // The visit chart grows, holds, then grows again.
  const barsTimeline = gsap.timeline({ repeat: -1, repeatDelay: 2.4, delay: 0.35 });
  bars.forEach((bar, index) => {
    const height = Number(bar.getAttribute('height') ?? 0);
    const y = Number(bar.getAttribute('y') ?? 0);
    barsTimeline.fromTo(
      bar,
      { attr: { height: 0, y: y + height } },
      { attr: { height, y }, duration: 0.7, ease: 'power3.out' },
      index * 0.09,
    );
  });
}

const BUILDERS: Record<IllustrationType, (root: Element) => void> = {
  checkin: buildCheckin,
  qa: buildQa,
  handoff: buildHandoff,
  records: buildRecords,
};

/**
 * Mounts one illustration and animates it with GSAP. The SVG is authored in its
 * finished state, so nothing is hidden when motion is reduced or unavailable.
 */
function StepIllustration({ type }: { type: IllustrationType }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const Scene = SCENES[type];

  useIsomorphicLayoutEffect(() => {
    const root = svgRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      BUILDERS[type](root);
    });

    return () => mm.revert();
  }, [type]);

  return (
    <svg
      ref={svgRef}
      className={styles.scene}
      viewBox="0 0 320 180"
      aria-hidden="true"
      focusable="false"
    >
      <Scene />
    </svg>
  );
}

function PillIcon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

function FeatureCheck() {
  return (
    <svg
      className={styles.featureCheckIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS.check}
    </svg>
  );
}

export default function OnboardingView() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const step = ONBOARDING_STEPS[currentStep];
  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;

  // Each step's copy arrives just after the illustration starts its own beat.
  useIsomorphicLayoutEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        root.querySelectorAll('[data-reveal]'),
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.45, stagger: 0.07, ease: 'power2.out' },
      );
    });

    return () => mm.revert();
  }, [currentStep]);

  async function completeOnboarding() {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      await fetch('/api/auth/onboarding-complete', {
        method: 'POST',
      });
    } catch (err) {
      console.warn('[onboarding] failed to clear onboarding cookie:', err);
    } finally {
      router.push('/');
      router.refresh();
    }
  }

  function handleNext() {
    if (isLastStep) {
      completeOnboarding();
    } else {
      setCurrentStep((prev) => Math.min(prev + 1, ONBOARDING_STEPS.length - 1));
    }
  }

  function handleBack() {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }

  return (
    <main className={styles.onboardingRoot}>
      <div className={styles.onboardingContainer}>
        {/* Top bar with Spotter logo & Skip button */}
        <header className={styles.topBar}>
          <div className={styles.brandLogoBox} aria-label="Spotter Logo">
            SPOTTER
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            className={styles.skipButton}
            disabled={isSubmitting}
            aria-label="Skip onboarding and go directly to dashboard"
          >
            Skip to Dashboard
          </button>
        </header>

        {/* Card containing step information */}
        <section className={styles.onboardingCard} aria-live="polite">
          <div className={styles.cardBody}>
            {/* Stepper Progress Bar */}
            <div className={styles.progressSection}>
              <div className={styles.progressMeta}>
                <span>{step.badge}</span>
                <span>{Math.round(((currentStep + 1) / ONBOARDING_STEPS.length) * 100)}%</span>
              </div>
              <div
                className={styles.trackBars}
                role="progressbar"
                aria-valuenow={currentStep + 1}
                aria-valuemin={1}
                aria-valuemax={ONBOARDING_STEPS.length}
                aria-label={`Step ${currentStep + 1} of ${ONBOARDING_STEPS.length}`}
              >
                {ONBOARDING_STEPS.map((_, idx) => (
                  <div
                    key={idx}
                    className={`${styles.trackBar} ${
                      idx === currentStep
                        ? styles.trackBarActive
                        : idx < currentStep
                          ? styles.trackBarCompleted
                          : ''
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Motion illustration for the current step */}
            <div className={styles.illustrationContainer}>
              <div className={styles.illustrationBadge}>
                <StepIllustration key={step.illustration} type={step.illustration} />
                <div className={styles.tagPill}>
                  <PillIcon name={step.tagIcon} />
                  <span>{step.tag}</span>
                </div>
              </div>
            </div>

            {/* Content */}
            <div key={currentStep} ref={contentRef} className={styles.slideContent}>
              <h1 data-reveal className={styles.slideTitle}>
                {step.title}
              </h1>
              <p data-reveal className={styles.slideDescription}>
                {step.description}
              </p>

              <ul className={styles.featureList}>
                {step.features.map((feature, idx) => (
                  <li key={idx} data-reveal className={styles.featureItem}>
                    <FeatureCheck />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Controls */}
            <div className={styles.controlsRow}>
              <button
                type="button"
                onClick={handleBack}
                disabled={currentStep === 0 || isSubmitting}
                className={styles.backButton}
                aria-label="Previous step"
              >
                Back
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
                className={styles.primaryButton}
              >
                {isSubmitting
                  ? 'Loading...'
                  : isLastStep
                    ? 'Go to Dashboard'
                    : 'Next Step →'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
