import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './paths';
import { PrivateRoute, PublicRoute } from './guards';
import { ErrorBoundary } from '../components/error';

// Lazy or direct page imports
import { CompanyLoginPage } from '../pages/CompanyLoginPage';
import { CompanySetupPasswordPage } from '../pages/CompanySetupPasswordPage';
import { CompanyForgotPasswordPage } from '../pages/CompanyForgotPasswordPage';
import { CompanyResetPasswordPage } from '../pages/CompanyResetPasswordPage';
import { CompanyDashboardPage } from '../pages/CompanyDashboardPage';
import { NotFoundPage } from '../pages/NotFoundPage';

/**
 * Enterprise Application Routing Architecture
 * 
 * Separates route declarations into:
 * 1. Public / Guest-only Routes (wrapped in PublicRoute - redirects logged-in users forward)
 * 2. Protected / Private Routes (wrapped in PrivateRoute - redirects unauthenticated users to login)
 * 3. Semi-public / Setup Routes (password initial setup)
 * 4. 404 Catch-all Fallback
 * 
 * Every route is protected by ErrorBoundary for enterprise resilience.
 */
export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* ============================================================
          PUBLIC / GUEST-ONLY ROUTES
          Restricted to unauthenticated users; authenticated users are
          automatically routed to the Dashboard.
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
            <CompanySetupPasswordPage />
          </ErrorBoundary>
        }
      />

      {/* ============================================================
          PROTECTED / PRIVATE CORPORATE ROUTES
          Restricted to authenticated B2B partner accounts with valid tokens.
          ============================================================ */}
      <Route
        element={
          <ErrorBoundary>
            <PrivateRoute />
          </ErrorBoundary>
        }
      >
        <Route path={ROUTES.DASHBOARD} element={<CompanyDashboardPage />} />
        {/* Future sub-routes (e.g. /dashboard/fleet, /dashboard/billing) can be added here */}
      </Route>

      {/* ============================================================
          ROOT REDIRECT & UNMATCHED FALLBACK
          ============================================================ */}
      {/* Root redirect: PublicRoute logic handles forwarding to /dashboard if logged in */}
      <Route
        path={ROUTES.ROOT}
        element={
          <PublicRoute redirectTo={ROUTES.DASHBOARD}>
            <Navigate to={ROUTES.LOGIN} replace />
          </PublicRoute>
        }
      />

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
