import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './paths';
import { PrivateRoute, PublicRoute } from './guards';
import { ErrorBoundary } from '../components/error';
import { useAuthStore } from '../store/useAuthStore';

import { PageLoader } from '../components/common/PageLoader';
import { defaultLoaderCoordinator } from '../components/common/loaderStateCoordinator';

/**
 * Wraps dynamic route imports with the loaderStateCoordinator.
 * Ensures the car drives through Phase 1 & 2 during download,
 * and executes its Phase 3 exit animation before rendering the resolved page.
 */
const loadWithLoaderTransition = <T,>(importFn: () => Promise<T>): Promise<T> => {
  defaultLoaderCoordinator.start();
  return importFn()
    .then(async (module) => {
      await defaultLoaderCoordinator.complete();
      return module;
    })
    .catch((err) => {
      defaultLoaderCoordinator.fail(err?.message || 'Failed to load page module');
      throw err;
    });
};

// Lazy-loaded page components for maximum bundle efficiency & lightning-fast initial load
const CompanyLoginPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanyLoginPage').then((m) => ({ default: m.CompanyLoginPage }))
  )
);
const CompanySetupPasswordPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanySetupPasswordPage').then((m) => ({ default: m.CompanySetupPasswordPage }))
  )
);
const CompanyForgotPasswordPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanyForgotPasswordPage').then((m) => ({ default: m.CompanyForgotPasswordPage }))
  )
);
const CompanyResetPasswordPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanyResetPasswordPage').then((m) => ({ default: m.CompanyResetPasswordPage }))
  )
);
const CompanyDashboardPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanyDashboardPage').then((m) => ({ default: m.CompanyDashboardPage }))
  )
);
const ActiveTripsPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/ActiveTripsPage').then((m) => ({ default: m.ActiveTripsPage }))
  )
);
const BookDriverPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/BookDriverPage').then((m) => ({ default: m.BookDriverPage }))
  )
);
const TripHistoryPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/TripHistoryPage').then((m) => ({ default: m.TripHistoryPage }))
  )
);
const MyRequestsPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/MyRequestsPage').then((m) => ({ default: m.MyRequestsPage }))
  )
);
const FleetVehiclesPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/FleetVehiclesPage').then((m) => ({ default: m.FleetVehiclesPage }))
  )
);
const InvoicesPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
  )
);
const RateCardPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/RateCardPage').then((m) => ({ default: m.RateCardPage }))
  )
);
const CompanyProfilePage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/CompanyProfilePage').then((m) => ({ default: m.CompanyProfilePage }))
  )
);
const NotFoundPage = React.lazy(() =>
  loadWithLoaderTransition(() =>
    import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
  )
);

/**
 * Root Redirector:
 * - If user is logged in with an active, valid token -> /dashboard
 * - Otherwise -> /login
 */
const RootRedirect: React.FC = () => {
  const status = useAuthStore((state) => state.status);
  const accessToken = useAuthStore((state) => state.accessToken);

  if (status === 'checking') {
    return <PageLoader />;
  }

  if (status === 'authenticated' && accessToken) {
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
    <React.Suspense fallback={<PageLoader />}>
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
          {/* Invoices & Settlement Statements */}
          <Route path={ROUTES.INVOICES} element={<InvoicesPage />} />
          <Route path="/invoices/*" element={<InvoicesPage />} />
          <Route path={ROUTES.RATE_CARD} element={<RateCardPage />} />
          <Route path={ROUTES.PROFILE} element={<CompanyProfilePage />} />
          <Route path="/company-profile" element={<Navigate to={ROUTES.PROFILE} replace />} />
          <Route path="/statements" element={<Navigate to={ROUTES.INVOICES} replace />} />
          <Route path="/dashboard/invoices" element={<Navigate to={ROUTES.INVOICES} replace />} />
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
    </React.Suspense>
  );
};

export default AppRoutes;
