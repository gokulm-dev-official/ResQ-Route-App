import { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import DistanceDisplay from './DistanceDisplay';

/**
 * DangerAlert — the critical alert card shown to vehicle users.
 *
 * Section 4.4 motion spec:
 * - Entrance: slides up with slight overshoot bounce (ease-out-back)
 * - Brief (~400ms) screen-edge red glow pulse, once
 * - Exit: slides back out over 200ms (never just vanishes)
 * - aria-live="assertive" for screen reader announcement
 *
 * Props:
 *   alert: { ambulanceNumber, distance, alertStatus, message } | null
 *   onDismiss: () => void (optional)
 */
export default function DangerAlert({ alert }) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [showGlow, setShowGlow] = useState(false);
  const [prevAlert, setPrevAlert] = useState(null);

  useEffect(() => {
    if (alert && alert.alertStatus === 'ACTIVE') {
      if (!visible) {
        // New alert entrance
        setVisible(true);
        setExiting(false);
        setShowGlow(true);

        // Optional haptic vibration
        try {
          if (navigator.vibrate) navigator.vibrate(200);
        } catch { /* not supported */ }

        // Clear glow after 400ms
        setTimeout(() => setShowGlow(false), 400);
      }
      setPrevAlert(alert);
    } else if (visible && (!alert || alert.alertStatus === 'CLEARED')) {
      // Alert clearing — graceful exit
      setExiting(true);
      setTimeout(() => {
        setVisible(false);
        setExiting(false);
        setPrevAlert(null);
      }, 200);
    }
  }, [alert]);

  const displayAlert = alert?.alertStatus === 'ACTIVE' ? alert : prevAlert;

  if (!visible || !displayAlert) return null;

  return (
    <>
      {/* Screen-edge red glow (once) */}
      {showGlow && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 99,
            animation: 'edgeGlow 400ms ease-out forwards',
          }}
        />
      )}

      {/* Alert card */}
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        style={{
          position: 'fixed',
          bottom: 'var(--space-6)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'calc(100% - 32px)',
          maxWidth: '480px',
          backgroundColor: 'var(--color-neutral-0)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-3)',
          border: '2px solid var(--color-danger)',
          padding: 'var(--space-5)',
          zIndex: 100,
          animation: exiting
            ? 'alertSlideOut 200ms var(--ease-exit) forwards'
            : 'alertSlideUp 300ms var(--ease-emphasis) forwards',
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
          }}
        >
          {/* Alert icon */}
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FEE2E2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={22} color="var(--color-danger)" />
          </div>

          <div style={{ flex: 1 }}>
            <h3
              style={{
                fontSize: 'var(--font-size-body-lg)',
                fontWeight: 700,
                color: 'var(--color-danger)',
                margin: 0,
              }}
            >
              ⚠ Ambulance Approaching
            </h3>
            <p
              style={{
                fontSize: 'var(--font-size-caption)',
                color: 'var(--color-neutral-700)',
                margin: '2px 0 0',
              }}
            >
              {displayAlert.ambulanceNumber || 'Emergency Vehicle'}
            </p>
          </div>

          {/* Distance readout */}
          <DistanceDisplay distance={displayAlert.distance} />
        </div>

        {/* Message */}
        <p
          style={{
            fontSize: 'var(--font-size-body)',
            color: 'var(--color-neutral-700)',
            margin: 0,
            padding: 'var(--space-3)',
            backgroundColor: '#FEF2F2',
            borderRadius: 'var(--radius-sm)',
            textAlign: 'center',
            fontWeight: 500,
          }}
        >
          Please make way for the approaching ambulance
        </p>

        {/* Screen reader text */}
        <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
          {displayAlert.message || `Ambulance approaching, ${(displayAlert.distance / 1000).toFixed(1)} kilometers away`}
        </span>
      </div>
    </>
  );
}
