import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import authService from '../services/authService';

/**
 * Navbar — top app bar with wordmark, status chip, and logout.
 *
 * @param {{ status?: string, statusColor?: string }} props
 *   status: journey status text (e.g., "Not Started", "Active", "Completed")
 *   statusColor: CSS color for the status chip background
 */
export default function Navbar({ status, statusColor }) {
  const navigate = useNavigate();
  const user = authService.getUser();

  const handleLogout = () => {
    authService.logout();
    navigate('/login', { replace: true });
  };

  // Determine chip colors
  const chipBg = statusColor || 'var(--color-neutral-100)';
  const chipText =
    statusColor === 'var(--color-success)'
      ? 'white'
      : statusColor === 'var(--color-ambulance)'
      ? 'white'
      : 'var(--color-neutral-700)';

  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 var(--screen-padding-desktop)',
        height: '64px',
        backgroundColor: 'var(--color-neutral-0)',
        borderBottom: '1px solid var(--color-neutral-200)',
        position: 'relative',
        zIndex: 10,
      }}
    >
      {/* Left: Wordmark */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span
          style={{
            fontFamily: 'var(--font-family)',
            fontSize: '1.25rem',
            fontWeight: 700,
            color: 'var(--color-primary)',
            letterSpacing: '-0.01em',
          }}
        >
          ResQRoute
        </span>
        {user?.vehicleNumber && (
          <span
            style={{
              fontSize: 'var(--font-size-caption)',
              fontWeight: 'var(--font-weight-caption)',
              color: 'var(--color-neutral-400)',
              padding: '2px 8px',
              backgroundColor: 'var(--color-neutral-100)',
              borderRadius: 'var(--radius-full)',
            }}
          >
            {user.vehicleNumber}
          </span>
        )}
      </div>

      {/* Center-right: Status chip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        {status && (
          <span
            style={{
              fontSize: 'var(--font-size-caption)',
              fontWeight: 'var(--font-weight-caption)',
              color: chipText,
              padding: '4px 12px',
              backgroundColor: chipBg,
              borderRadius: 'var(--radius-full)',
              transition: `background-color var(--duration-standard) var(--ease-standard)`,
            }}
          >
            {status}
          </span>
        )}

        {/* Right: Logout */}
        <button
          onClick={handleLogout}
          title="Logout"
          aria-label="Logout"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '40px',
            height: '40px',
            minWidth: '44px',
            minHeight: '44px',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'transparent',
            color: 'var(--color-neutral-400)',
            cursor: 'pointer',
            transition: `all var(--duration-micro) var(--ease-standard)`,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--color-neutral-100)';
            e.currentTarget.style.color = 'var(--color-neutral-700)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = 'var(--color-neutral-400)';
          }}
        >
          <LogOut size={20} />
        </button>
      </div>
    </nav>
  );
}
