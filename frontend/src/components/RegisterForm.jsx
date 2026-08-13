import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Lock, Phone, Car, Loader2, Check, X, Ambulance } from 'lucide-react';
import authService from '../services/authService';

/**
 * RegisterForm — role-selection segmented control + contextual form fields.
 * Section 4.2: Ambulance/Vehicle toggle, live password match indicator,
 * inline error banner, animated transitions.
 */
export default function RegisterForm() {
  const navigate = useNavigate();
  const [role, setRole] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    vehicleNumber: '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [exiting, setExiting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
    if (fieldErrors[e.target.name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[e.target.name];
        return next;
      });
    }
  };

  const passwordsMatch =
    form.password.length > 0 &&
    form.confirmPassword.length > 0 &&
    form.password === form.confirmPassword;

  const passwordsMismatch =
    form.confirmPassword.length > 0 && form.password !== form.confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    if (!role) {
      setError('Please select a role: Ambulance or Vehicle');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }

    setLoading(true);

    try {
      const data = await authService.register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        phone: form.phone.trim(),
        role: role,
        vehicleNumber: form.vehicleNumber.trim(),
      });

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
      if (err.response?.data?.errors) {
        setFieldErrors(err.response.data.errors);
      }
      const message =
        err.response?.data?.message || 'Registration failed. Please try again.';
      setError(message);
    }
  };

  // Shared input styling
  const inputStyle = {
    width: '100%',
    height: '48px',
    padding: '0 var(--space-4) 0 40px',
    fontSize: 'var(--font-size-body)',
    color: 'var(--color-neutral-900)',
    backgroundColor: 'var(--color-neutral-0)',
    border: '1.5px solid var(--color-neutral-200)',
    borderRadius: 'var(--radius-md)',
    outline: 'none',
    transition: 'border-color var(--duration-micro) var(--ease-standard)',
  };

  const labelStyle = {
    display: 'block',
    fontSize: 'var(--font-size-body)',
    fontWeight: 'var(--font-weight-body-lg)',
    color: 'var(--color-neutral-700)',
    marginBottom: 'var(--space-1)',
  };

  const iconStyle = {
    position: 'absolute',
    left: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--color-neutral-400)',
    pointerEvents: 'none',
  };

  const focusHandler = (e) => (e.target.style.borderColor = 'var(--color-primary)');
  const blurHandler = (e) => (e.target.style.borderColor = 'var(--color-neutral-200)');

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
          maxWidth: '460px',
          backgroundColor: 'var(--color-neutral-0)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-1)',
          padding: 'var(--space-8)',
          animation: exiting
            ? 'fadeOut 300ms var(--ease-exit) forwards'
            : 'slideUpIn 350ms var(--ease-entrance) forwards',
          maxHeight: '95vh',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-6)' }}>
          <h1
            style={{
              fontSize: 'var(--font-size-h1)',
              lineHeight: 'var(--line-height-h1)',
              fontWeight: 'var(--font-weight-h1)',
              color: 'var(--color-neutral-900)',
              marginBottom: 'var(--space-2)',
            }}
          >
            Create Account
          </h1>
          <p style={{ fontSize: 'var(--font-size-body)', color: 'var(--color-neutral-400)' }}>
            Join ResQRoute as an ambulance or vehicle user
          </p>
        </div>

        {/* Role Segmented Control */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-2)',
            marginBottom: 'var(--space-6)',
            padding: 'var(--space-1)',
            backgroundColor: 'var(--color-neutral-100)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          {/* Ambulance option */}
          <button
            type="button"
            onClick={() => setRole('AMBULANCE')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-2)',
              height: '48px',
              minHeight: '44px',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--font-size-body)',
              fontWeight: role === 'AMBULANCE' ? 600 : 400,
              cursor: 'pointer',
              transition: 'all var(--duration-standard) var(--ease-standard)',
              backgroundColor:
                role === 'AMBULANCE' ? 'var(--color-primary)' : 'transparent',
              color: role === 'AMBULANCE' ? 'white' : 'var(--color-neutral-700)',
              boxShadow: role === 'AMBULANCE' ? 'var(--shadow-1)' : 'none',
            }}
          >
            <Ambulance size={18} />
            Ambulance
          </button>

          {/* Vehicle option */}
          <button
            type="button"
            onClick={() => setRole('VEHICLE')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-2)',
              height: '48px',
              minHeight: '44px',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--font-size-body)',
              fontWeight: role === 'VEHICLE' ? 600 : 400,
              cursor: 'pointer',
              transition: 'all var(--duration-standard) var(--ease-standard)',
              backgroundColor:
                role === 'VEHICLE' ? 'var(--color-primary)' : 'transparent',
              color: role === 'VEHICLE' ? 'white' : 'var(--color-neutral-700)',
              boxShadow: role === 'VEHICLE' ? 'var(--shadow-1)' : 'none',
            }}
          >
            <Car size={18} />
            Vehicle
          </button>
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

        {/* Form — shown only after role selection */}
        {role && (
          <form
            onSubmit={handleSubmit}
            style={{ animation: 'fadeIn 200ms var(--ease-entrance)' }}
          >
            {/* Full Name */}
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label htmlFor="reg-name" style={labelStyle}>Full Name</label>
              <div style={{ position: 'relative' }}>
                <User size={18} style={iconStyle} />
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  style={{
                    ...inputStyle,
                    borderColor: fieldErrors.name ? 'var(--color-danger)' : undefined,
                  }}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
              </div>
              {fieldErrors.name && (
                <span style={{ fontSize: 'var(--font-size-caption)', color: 'var(--color-danger)', marginTop: '2px', display: 'block' }}>
                  {fieldErrors.name}
                </span>
              )}
            </div>

            {/* Email */}
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label htmlFor="reg-email" style={labelStyle}>Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={iconStyle} />
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  style={{
                    ...inputStyle,
                    borderColor: fieldErrors.email ? 'var(--color-danger)' : undefined,
                  }}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
              </div>
              {fieldErrors.email && (
                <span style={{ fontSize: 'var(--font-size-caption)', color: 'var(--color-danger)', marginTop: '2px', display: 'block' }}>
                  {fieldErrors.email}
                </span>
              )}
            </div>

            {/* Phone */}
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label htmlFor="reg-phone" style={labelStyle}>Phone Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={18} style={iconStyle} />
                <input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+1 234 567 8900"
                  style={{
                    ...inputStyle,
                    borderColor: fieldErrors.phone ? 'var(--color-danger)' : undefined,
                  }}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
              </div>
            </div>

            {/* Vehicle/Ambulance Number */}
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label htmlFor="reg-vehicle" style={labelStyle}>
                {role === 'AMBULANCE' ? 'Ambulance Number' : 'Vehicle Number'}
              </label>
              <div style={{ position: 'relative' }}>
                {role === 'AMBULANCE' ? (
                  <Ambulance size={18} style={iconStyle} />
                ) : (
                  <Car size={18} style={iconStyle} />
                )}
                <input
                  id="reg-vehicle"
                  name="vehicleNumber"
                  type="text"
                  required
                  value={form.vehicleNumber}
                  onChange={handleChange}
                  placeholder={role === 'AMBULANCE' ? 'AMB-001' : 'KA-01-AB-1234'}
                  style={{
                    ...inputStyle,
                    borderColor: fieldErrors.vehicleNumber ? 'var(--color-danger)' : undefined,
                  }}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
              </div>
            </div>

            {/* Password */}
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label htmlFor="reg-password" style={labelStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={iconStyle} />
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Min 6 characters"
                  style={inputStyle}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
              </div>
            </div>

            {/* Confirm Password + live match indicator */}
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label htmlFor="reg-confirm" style={labelStyle}>Confirm Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={iconStyle} />
                <input
                  id="reg-confirm"
                  name="confirmPassword"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter password"
                  style={{
                    ...inputStyle,
                    paddingRight: '40px',
                    borderColor: passwordsMismatch
                      ? 'var(--color-danger)'
                      : passwordsMatch
                      ? 'var(--color-success)'
                      : undefined,
                  }}
                  onFocus={focusHandler}
                  onBlur={blurHandler}
                />
                {/* Match indicator */}
                {(passwordsMatch || passwordsMismatch) && (
                  <span
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {passwordsMatch ? (
                      <Check size={18} color="var(--color-success)" />
                    ) : (
                      <X size={18} color="var(--color-danger)" />
                    )}
                  </span>
                )}
              </div>
              {fieldErrors.confirmPassword && (
                <span style={{ fontSize: 'var(--font-size-caption)', color: 'var(--color-danger)', marginTop: '2px', display: 'block' }}>
                  {fieldErrors.confirmPassword}
                </span>
              )}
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
                backgroundColor: loading ? 'var(--color-primary-dark)' : 'var(--color-primary)',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all var(--duration-micro) var(--ease-standard)',
                opacity: loading ? 0.85 : 1,
              }}
              onMouseEnter={(e) => {
                if (!loading) e.currentTarget.style.backgroundColor = 'var(--color-primary-dark)';
              }}
              onMouseLeave={(e) => {
                if (!loading) e.currentTarget.style.backgroundColor = 'var(--color-primary)';
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
                  Creating account…
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>
        )}

        {/* Prompt if no role selected */}
        {!role && (
          <p
            style={{
              textAlign: 'center',
              fontSize: 'var(--font-size-body)',
              color: 'var(--color-neutral-400)',
              padding: 'var(--space-8) 0',
            }}
          >
            Select your role above to continue
          </p>
        )}

        {/* Footer link */}
        <p
          style={{
            textAlign: 'center',
            marginTop: 'var(--space-6)',
            fontSize: 'var(--font-size-body)',
            color: 'var(--color-neutral-400)',
          }}
        >
          Already have an account?{' '}
          <Link
            to="/login"
            style={{
              color: 'var(--color-primary)',
              fontWeight: 500,
              textDecoration: 'none',
            }}
          >
            Sign In
          </Link>
        </p>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
