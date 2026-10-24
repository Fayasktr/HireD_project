import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './paths';
import { PrivateRoute, PublicRoute } from './guards';
import { ErrorBoundary } from '../components/error';
import { useAuthStore } from '../store/useAuthStore';
import { tokenStorage } from '../services/tokenStorage';

// Page components
import { CompanyLoginPage } from '../pages/CompanyLoginPage';
import { CompanySetupPasswordPage } from '../pages/CompanySetupPasswordPage';
import { CompanyForgotPasswordPage } from '../pages/CompanyForgotPasswordPage';
import { CompanyResetPasswordPage } from '../pages/CompanyResetPasswordPage';
import { CompanyDashboardPage } from '../pages/CompanyDashboardPage';
import { ActiveTripsPage } from '../pages/ActiveTripsPage';
import { BookDriverPage } from '../pages/BookDriverPage';
import { TripHistoryPage } from '../pages/TripHistoryPage';
import { MyRequestsPage } from '../pages/MyRequestsPage';
import { FleetVehiclesPage } from '../pages/FleetVehiclesPage';
import { NotFoundPage } from '../pages/NotFoundPage';

/**
 * Root Redirector:
 * - If user is logged in with an active, valid token -> /dashboard
 * - Otherwise -> /login
 */
const RootRedirect: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasActiveToken = tokenStorage.hasValidActiveToken();

  if (isAuthenticated && hasActiveToken) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return <Navigate to={ROUTES.LOGIN} replace />;
};

/**
 * Enterprise Application Routing Architecture
 *
 * Guarantees:
 * 1. Logged-in partners only see protected dashboard & operational modules.
 * 2. Logged-in partners visiting login/auth routes are redirected to dashboard.
 * 3. Logged-out or expired token users are immediately redirected to login.
 * 4. Tokens and session data persist across page refreshes and multi-tab sessions.
 * 5. Every route is protected by ErrorBoundary for enterprise resilience.
 */
export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* ============================================================
          PUBLIC / GUEST-ONLY ROUTES
          Restricted to unauthenticated users; authenticated users with
          active tokens are automatically routed to the Dashboard.
          ============================================================ */}
      <Route
        element={
          <ErrorBoundary>
            <PublicRoute />
          </ErrorBoundary>
        }
      >
        <Route path={ROUTES.LOGIN} element={<CompanyLoginPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<CompanyForgotPasswordPage />} />
        <Route path={ROUTES.RESET_PASSWORD} element={<CompanyResetPasswordPage />} />
      </Route>

      {/* ============================================================
          PASSWORD SETUP LIFECYCLE ROUTE
          Allows first-time password setup with setupToken session.
          ============================================================ */}
      <Route
        path={ROUTES.SETUP_PASSWORD}
        element={
          <ErrorBoundary>
            <PublicRoute redirectTo={ROUTES.DASHBOARD}>
              <CompanySetupPasswordPage />
            </PublicRoute>
          </ErrorBoundary>
        }
      />

      {/* ============================================================
          PROTECTED / PRIVATE CORPORATE ROUTES
          Strictly restricted to authenticated B2B partner accounts with
          active, valid tokens. Rehydrated from storage upon page refresh.
          ============================================================ */}
      <Route
        element={
          <ErrorBoundary>
            <PrivateRoute />
          </ErrorBoundary>
        }
      >
        <Route path={ROUTES.DASHBOARD} element={<CompanyDashboardPage />} />
        <Route path={ROUTES.BOOK_DRIVER} element={<BookDriverPage />} />
        <Route path={ROUTES.MY_REQUESTS} element={<MyRequestsPage />} />

        {/* Fleet & Vehicles — dedicated standalone page */}
        <Route path={ROUTES.VEHICLES} element={<FleetVehiclesPage />} />
        <Route path="/vehicle" element={<Navigate to={ROUTES.VEHICLES} replace />} />
        <Route path="/vehicles/*" element={<FleetVehiclesPage />} />
        <Route path="/fleet" element={<Navigate to={ROUTES.VEHICLES} replace />} />
        <Route path="/dashboard/fleet" element={<Navigate to={ROUTES.VEHICLES} replace />} />
        <Route path={ROUTES.TRIP_HISTORY} element={<TripHistoryPage />} />
        <Route path="/history" element={<Navigate to={ROUTES.TRIP_HISTORY} replace />} />
        <Route path="/trip-history/*" element={<TripHistoryPage />} />
        <Route path="/dashboard/history" element={<Navigate to={ROUTES.TRIP_HISTORY} replace />} />
        {/* Wildcard nested support for future dashboard sub-views */}
        <Route path={`${ROUTES.DASHBOARD}/*`} element={<CompanyDashboardPage />} />
        <Route path={ROUTES.ACTIVE_TRIPS} element={<ActiveTripsPage />} />
      </Route>

      {/* ============================================================
          ROOT REDIRECT & UNMATCHED FALLBACK
          ============================================================ */}
      <Route path={ROUTES.ROOT} element={<RootRedirect />} />

      {/* 404 Unmatched Route */}
      <Route
        path="*"
        element={
          <ErrorBoundary>
            <NotFoundPage />
          </ErrorBoundary>
        }
      />
    </Routes>
  );
};

export default AppRoutes;
