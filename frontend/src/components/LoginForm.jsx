import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, Loader2 } from 'lucide-react';
import authService from '../services/authService';

/**
 * LoginForm — centered card with floating-label inputs, inline validation,
 * and smooth transitions per Section 4.1.
 */
export default function LoginForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exiting, setExiting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await authService.login({
        email: form.email.trim(),
        password: form.password,
      });

      // Animate card exit before navigating
      setExiting(true);
      setTimeout(() => {
        if (data.role === 'AMBULANCE') {
          navigate('/ambulance', { replace: true });
        } else {
          navigate('/vehicle', { replace: true });
        }
      }, 300);
    } catch (err) {
      setLoading(false);
      const message =
        err.response?.data?.message || 'Invalid email or password';
      setError(message);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--screen-padding-mobile)',
        backgroundColor: 'var(--color-neutral-100)',
        backgroundImage:
          'url("data:image/svg+xml,%3Csvg width=\'400\' height=\'400\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cdefs%3E%3Cpattern id=\'grid\' width=\'40\' height=\'40\' patternUnits=\'userSpaceOnUse\'%3E%3Cpath d=\'M0 40L40 0M-10 10L10-10M30 50L50 30\' stroke=\'%23E3E7ED\' stroke-width=\'0.5\' fill=\'none\' opacity=\'0.4\'/%3E%3C/pattern%3E%3C/defs%3E%3Crect width=\'400\' height=\'400\' fill=\'url(%23grid)\'/%3E%3C/svg%3E")',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          backgroundColor: 'var(--color-neutral-0)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-1)',
          padding: 'var(--space-10)',
          animation: exiting
            ? 'fadeOut 300ms var(--ease-exit) forwards'
            : 'slideUpIn 350ms var(--ease-entrance) forwards',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
          <h1
            style={{
              fontSize: 'var(--font-size-h1)',
              lineHeight: 'var(--line-height-h1)',
              fontWeight: 'var(--font-weight-h1)',
              color: 'var(--color-neutral-900)',
              marginBottom: 'var(--space-2)',
            }}
          >
            Welcome Back
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-body)',
              color: 'var(--color-neutral-400)',
            }}
          >
            Sign in to your ResQRoute account
          </p>
        </div>

        {/* Error Banner */}
        {error && (
          <div
            style={{
              padding: 'var(--space-3) var(--space-4)',
              marginBottom: 'var(--space-4)',
              backgroundColor: '#FEE2E2',
              border: '1px solid #FECACA',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-danger)',
              fontSize: 'var(--font-size-body)',
              fontWeight: 500,
              animation: 'slideUpIn 150ms var(--ease-entrance)',
            }}
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <label
              htmlFor="login-email"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-body)',
                fontWeight: 'var(--font-weight-body-lg)',
                color: 'var(--color-neutral-700)',
                marginBottom: 'var(--space-1)',
              }}
            >
              Email
            </label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={18}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-neutral-400)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                style={{
                  width: '100%',
                  height: '48px',
                  padding: '0 var(--space-4) 0 40px',
                  fontSize: 'var(--font-size-body)',
                  color: 'var(--color-neutral-900)',
                  backgroundColor: 'var(--color-neutral-0)',
                  border: '1.5px solid var(--color-neutral-200)',
                  borderRadius: 'var(--radius-md)',
                  outline: 'none',
                  transition: `border-color var(--duration-micro) var(--ease-standard)`,
                }}
                onFocus={(e) =>
                  (e.target.style.borderColor = 'var(--color-primary)')
                }
                onBlur={(e) =>
                  (e.target.style.borderColor = 'var(--color-neutral-200)')
                }
              />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <label
              htmlFor="login-password"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-body)',
                fontWeight: 'var(--font-weight-body-lg)',
                color: 'var(--color-neutral-700)',
                marginBottom: 'var(--space-1)',
              }}
            >
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={18}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-neutral-400)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="login-password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                style={{
                  width: '100%',
                  height: '48px',
                  padding: '0 var(--space-4) 0 40px',
                  fontSize: 'var(--font-size-body)',
                  color: 'var(--color-neutral-900)',
                  backgroundColor: 'var(--color-neutral-0)',
                  border: '1.5px solid var(--color-neutral-200)',
                  borderRadius: 'var(--radius-md)',
                  outline: 'none',
                  transition: `border-color var(--duration-micro) var(--ease-standard)`,
                }}
                onFocus={(e) =>
                  (e.target.style.borderColor = 'var(--color-primary)')
                }
                onBlur={(e) =>
                  (e.target.style.borderColor = 'var(--color-neutral-200)')
                }
              />
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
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
              backgroundColor: loading
                ? 'var(--color-primary-dark)'
                : 'var(--color-primary)',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: `all var(--duration-micro) var(--ease-standard)`,
              opacity: loading ? 0.85 : 1,
            }}
            onMouseEnter={(e) => {
              if (!loading)
                e.currentTarget.style.backgroundColor =
                  'var(--color-primary-dark)';
            }}
            onMouseLeave={(e) => {
              if (!loading)
                e.currentTarget.style.backgroundColor = 'var(--color-primary)';
            }}
          >
            {loading ? (
              <>
                <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
                Signing in…
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Footer link */}
        <p
          style={{
            textAlign: 'center',
            marginTop: 'var(--space-6)',
            fontSize: 'var(--font-size-body)',
            color: 'var(--color-neutral-400)',
          }}
        >
          Don't have an account?{' '}
          <Link
            to="/register"
            style={{
              color: 'var(--color-primary)',
              fontWeight: 500,
              textDecoration: 'none',
            }}
          >
            Register
          </Link>
        </p>
      </div>

      {/* Spinner keyframe (inline) */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
