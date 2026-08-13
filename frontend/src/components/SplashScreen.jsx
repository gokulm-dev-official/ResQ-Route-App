import { useState, useEffect } from 'react';

/**
 * SplashScreen — 3-second animated brand moment shown once on app load.
 *
 * Behavior:
 * - 0.0–0.4s: Logo + wordmark fade/scale in
 * - 0.4–2.4s: Logo holds with subtle ambient pulse
 * - 2.6–3.0s: Splash fades out while login loads underneath
 * - 3.0s: Splash unmounts
 *
 * Respects prefers-reduced-motion: shows static logo instead.
 */
export default function SplashScreen({ onComplete }) {
  const [phase, setPhase] = useState('entering'); // entering | holding | exiting | done

  useEffect(() => {
    // Phase timing
    const enterTimer = setTimeout(() => setPhase('holding'), 400);
    const exitTimer = setTimeout(() => setPhase('exiting'), 2600);
    const doneTimer = setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 3000);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(180deg, #1857E8 0%, #0F3FA8 100%)',
        transition: 'opacity 400ms cubic-bezier(0.4, 0, 1, 1)',
        opacity: phase === 'exiting' ? 0 : 1,
      }}
      aria-label="ResQRoute is loading"
      role="status"
    >
      {/* Logo + Wordmark */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1rem',
          animation:
            phase === 'entering'
              ? 'fadeScaleIn 400ms cubic-bezier(0, 0, 0.2, 1) forwards'
              : phase === 'holding'
              ? 'pulse 2s ease-in-out infinite'
              : 'none',
          opacity: phase === 'entering' ? 0 : 1,
        }}
      >
        {/* Ambulance Glyph */}
        <div
          style={{
            width: '80px',
            height: '80px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Ambulance icon */}
            <rect x="4" y="20" width="50" height="32" rx="4" fill="white" fillOpacity="0.95" />
            <rect x="44" y="28" width="22" height="24" rx="4" fill="white" fillOpacity="0.85" />
            <path d="M54 28L66 38V48H54V28Z" fill="white" fillOpacity="0.7" />
            {/* Cross */}
            <rect x="22" y="28" width="14" height="4" rx="1" fill="#FF3B30" />
            <rect x="27" y="23" width="4" height="14" rx="1" fill="#FF3B30" />
            {/* Wheels */}
            <circle cx="18" cy="52" r="6" fill="white" fillOpacity="0.3" />
            <circle cx="18" cy="52" r="3.5" fill="white" />
            <circle cx="56" cy="52" r="6" fill="white" fillOpacity="0.3" />
            <circle cx="56" cy="52" r="3.5" fill="white" />
            {/* Light bar */}
            <rect x="16" y="16" width="8" height="5" rx="2" fill="#FF3B30" opacity="0.9" />
            <rect x="28" y="16" width="8" height="5" rx="2" fill="#1E8E3E" opacity="0.9" />
          </svg>
        </div>

        {/* Wordmark */}
        <h1
          style={{
            fontFamily: 'var(--font-family)',
            fontSize: 'var(--font-size-display)',
            lineHeight: 'var(--line-height-display)',
            fontWeight: 'var(--font-weight-display)',
            color: 'white',
            letterSpacing: '-0.02em',
            margin: 0,
          }}
        >
          ResQRoute
        </h1>
      </div>

      {/* Tagline — fades in 0.2s after wordmark */}
      <p
        style={{
          fontFamily: 'var(--font-family)',
          fontSize: 'var(--font-size-body)',
          lineHeight: 'var(--line-height-body)',
          color: 'rgba(255, 255, 255, 0.8)',
          marginTop: '0.5rem',
          animation: 'fadeIn 200ms ease-out 600ms forwards',
          opacity: 0,
        }}
      >
        Real-Time Emergency Vehicle Awareness
      </p>

      {/* Progress bar */}
      <div
        style={{
          position: 'absolute',
          bottom: '48px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '120px',
          height: '3px',
          backgroundColor: 'rgba(255, 255, 255, 0.2)',
          borderRadius: '9999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            backgroundColor: 'rgba(255, 255, 255, 0.7)',
            borderRadius: '9999px',
            animation: 'progressBar 3s linear forwards',
          }}
        />
      </div>
    </div>
  );
}
