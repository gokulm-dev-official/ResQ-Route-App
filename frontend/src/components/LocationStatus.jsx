import { MapPin, WifiOff, AlertTriangle } from 'lucide-react';

/**
 * LocationStatus — displays GPS and connectivity status as in-app cards.
 * Section 6: GPS permission denied, WebSocket disconnected, etc.
 *
 * Props:
 *   gpsError: string | null
 *   wsConnected: boolean
 *   onRetryGps: () => void
 */
export default function LocationStatus({ gpsError, wsConnected = true, onRetryGps }) {
  return (
    <>
      {/* GPS Error Card */}
      {gpsError && (
        <div
          style={{
            padding: 'var(--space-4)',
            backgroundColor: '#FFF3E0',
            border: '1px solid #FFE0B2',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            animation: 'slideUpIn 200ms var(--ease-entrance)',
          }}
          role="alert"
        >
          <AlertTriangle size={20} color="var(--color-warning)" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 'var(--font-size-body)', fontWeight: 500, color: 'var(--color-neutral-900)', margin: 0 }}>
              GPS Access Required
            </p>
            <p style={{ fontSize: 'var(--font-size-caption)', color: 'var(--color-neutral-700)', margin: '2px 0 0 0' }}>
              {gpsError}
            </p>
          </div>
          {onRetryGps && (
            <button
              onClick={onRetryGps}
              style={{
                padding: 'var(--space-2) var(--space-4)',
                fontSize: 'var(--font-size-caption)',
                fontWeight: 'var(--font-weight-body-lg)',
                color: 'var(--color-primary)',
                backgroundColor: 'white',
                border: '1px solid var(--color-primary)',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer',
                minWidth: '44px',
                minHeight: '36px',
                whiteSpace: 'nowrap',
              }}
            >
              Try Again
            </button>
          )}
        </div>
      )}

      {/* WebSocket disconnected banner */}
      {!wsConnected && (
        <div
          style={{
            padding: 'var(--space-2) var(--space-4)',
            backgroundColor: '#FFF8E1',
            border: '1px solid #FFF176',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            fontSize: 'var(--font-size-caption)',
            color: 'var(--color-neutral-700)',
            animation: 'slideUpIn 150ms var(--ease-entrance)',
          }}
          role="status"
        >
          <WifiOff size={14} color="var(--color-warning)" />
          <span>Real-time connection lost. Reconnecting…</span>
          <span
            style={{
              display: 'inline-block',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-warning)',
              animation: 'pulse 1.5s ease-in-out infinite',
              marginLeft: '4px',
            }}
          />
        </div>
      )}
    </>
  );
}
