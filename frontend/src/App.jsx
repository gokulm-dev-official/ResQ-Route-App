import { useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SplashScreen from './components/SplashScreen';
import LoginForm from './components/LoginForm';
import RegisterForm from './components/RegisterForm';
import ProtectedRoute from './components/ProtectedRoute';
import AmbulanceDashboard from './pages/AmbulanceDashboard';
import VehicleDashboard from './pages/VehicleDashboard';
import authService from './services/authService';

/**
 * App — root component with splash screen gate and routing.
 *
 * Flow:
 * 1. App loads → SplashScreen shows for ~3 seconds
 * 2. Splash completes → routes become interactive
 * 3. If user is already logged in (JWT in localStorage), redirect to dashboard
 * 4. Otherwise, show Login/Register
 */
export default function App() {
  const [booting, setBooting] = useState(true);

  const handleSplashComplete = useCallback(() => {
    setBooting(false);
  }, []);

  return (
    <BrowserRouter>
      {/* Splash screen gate — shown once on load */}
      {booting && <SplashScreen onComplete={handleSplashComplete} />}

      {/* Routes render behind the splash (pre-loaded), become interactive when splash exits */}
      <div
        style={{
          opacity: booting ? 0 : 1,
          transition: 'opacity 400ms cubic-bezier(0, 0, 0.2, 1)',
          minHeight: '100vh',
        }}
      >
        <Routes>
          {/* Public routes */}
          <Route
            path="/login"
            element={
              authService.isAuthenticated() ? (
                <Navigate
                  to={
                    authService.hasRole('AMBULANCE')
                      ? '/ambulance'
                      : '/vehicle'
                  }
                  replace
                />
              ) : (
                <LoginForm />
              )
            }
          />
          <Route
            path="/register"
            element={
              authService.isAuthenticated() ? (
                <Navigate
                  to={
                    authService.hasRole('AMBULANCE')
                      ? '/ambulance'
                      : '/vehicle'
                  }
                  replace
                />
              ) : (
                <RegisterForm />
              )
            }
          />

          {/* Protected routes */}
          <Route
            path="/ambulance"
            element={
              <ProtectedRoute requiredRole="AMBULANCE">
                <AmbulanceDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vehicle"
            element={
              <ProtectedRoute requiredRole="VEHICLE">
                <VehicleDashboard />
              </ProtectedRoute>
            }
          />

          {/* Default redirect */}
          <Route
            path="*"
            element={
              authService.isAuthenticated() ? (
                <Navigate
                  to={
                    authService.hasRole('AMBULANCE')
                      ? '/ambulance'
                      : '/vehicle'
                  }
                  replace
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
