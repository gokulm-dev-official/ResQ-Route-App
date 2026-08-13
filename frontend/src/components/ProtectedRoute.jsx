import { Navigate } from 'react-router-dom';
import authService from '../services/authService';

/**
 * ProtectedRoute — guards routes by authentication and role.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children - The component to render if authorized
 * @param {'AMBULANCE'|'VEHICLE'} [props.requiredRole] - Optional role requirement
 */
export default function ProtectedRoute({ children, requiredRole }) {
  // Not authenticated → redirect to login
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  // Role check: if a specific role is required and user doesn't have it
  if (requiredRole && !authService.hasRole(requiredRole)) {
    // Redirect to the correct dashboard based on their actual role
    const user = authService.getUser();
    if (user?.role === 'AMBULANCE') {
      return <Navigate to="/ambulance" replace />;
    }
    if (user?.role === 'VEHICLE') {
      return <Navigate to="/vehicle" replace />;
    }
    // Fallback: no valid role, force logout
    authService.logout();
    return <Navigate to="/login" replace />;
  }

  return children;
}
