import { Loader2 } from 'lucide-react';

/**
 * JourneyControls — morphing Start/Stop journey button per Section 4.3.
 *
 * The button morphs in place: Primary (Start Journey) → Dark (Stop Journey)
 * with a label crossfade rather than separate buttons appearing/disappearing.
 *
 * Props:
 *   status: 'NOT_STARTED' | 'ACTIVE' | 'COMPLETED' | null
 *   onStart: () => void
 *   onStop: () => void
 *   loading: boolean
 *   disabled: boolean — disables the button (e.g., no route calculated yet)
 */
export default function JourneyControls({ status, onStart, onStop, loading = false, disabled = false }) {
  const isActive = status === 'ACTIVE';
  const isNotStarted = status === 'NOT_STARTED';
  const isCompleted = status === 'COMPLETED';

  // No journey created yet — show disabled "Start Journey"
  if (!status || isCompleted) {
    return (
      <button
        disabled
        style={{
          width: '100%',
          height: '48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-2)',
          fontSize: 'var(--font-size-body-lg)',
          fontWeight: 'var(--font-weight-body-lg)',
          color: 'var(--color-neutral-400)',
          backgroundColor: 'var(--color-neutral-200)',
          border: 'none',
          borderRadius: 'var(--radius-md)',
          cursor: 'not-allowed',
        }}
      >
        {isCompleted ? 'Journey Completed' : 'Calculate a route first'}
      </button>
    );
  }

  const handleClick = () => {
    if (loading) return;
    if (isActive) {
      onStop?.();
    } else if (isNotStarted) {
      onStart?.();
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading || disabled}
      style={{
        width: '100%',
        height: '48px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        fontSize: 'var(--font-size-body-lg)',
        fontWeight: 'var(--font-weight-body-lg)',
        color: 'white',
        backgroundColor: isActive
          ? 'var(--color-neutral-900)'
          : 'var(--color-primary)',
        border: 'none',
        borderRadius: 'var(--radius-md)',
        cursor: loading || disabled ? 'not-allowed' : 'pointer',
        transition: 'all var(--duration-standard) var(--ease-standard)',
        opacity: loading || disabled ? 0.7 : 1,
      }}
      onMouseEnter={(e) => {
        if (!loading && !disabled) {
          e.currentTarget.style.backgroundColor = isActive
            ? '#2a2f35'
            : 'var(--color-primary-dark)';
        }
      }}
      onMouseLeave={(e) => {
        if (!loading && !disabled) {
          e.currentTarget.style.backgroundColor = isActive
            ? 'var(--color-neutral-900)'
            : 'var(--color-primary)';
        }
      }}
    >
      {loading ? (
        <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
      ) : null}
      <span
        style={{
          transition: 'opacity var(--duration-micro) var(--ease-standard)',
        }}
      >
        {loading
          ? isActive
            ? 'Stopping…'
            : 'Starting…'
          : isActive
          ? 'Stop Journey'
          : 'Start Journey'}
      </span>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </button>
  );
}
