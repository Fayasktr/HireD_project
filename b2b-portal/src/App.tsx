import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompanyLoginPage } from './pages/CompanyLoginPage';
import { CompanySetupPasswordPage } from './pages/CompanySetupPasswordPage';
import { CompanyForgotPasswordPage } from './pages/CompanyForgotPasswordPage';
import { CompanyResetPasswordPage } from './pages/CompanyResetPasswordPage';
import { CompanyDashboardPage } from './pages/CompanyDashboardPage';
import { ActiveTripsPage } from './pages/ActiveTripsPage';
import './App.css';

export const App: React.FC = () => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 5 * 60 * 1000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Company Login Route */}
          <Route path="/login" element={<CompanyLoginPage />} />

          {/* First-Time Permanent Password Setup Route */}
          <Route path="/setup-password" element={<CompanySetupPasswordPage />} />

          {/* Password Reset Lifecycle: Step A - Forgot Password */}
          <Route path="/forgot-password" element={<CompanyForgotPasswordPage />} />

          {/* Password Reset Lifecycle: Step B & C - Verify Token & Reset Password */}
          <Route path="/reset-password" element={<CompanyResetPasswordPage />} />

          {/* Forward Page: Company Operations Dashboard */}
          <Route path="/dashboard" element={<CompanyDashboardPage />} />

          {/* Active Trips & Live Dispatch Route */}
          <Route path="/active-trips" element={<ActiveTripsPage />} />

          {/* Default route forwards to /login */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
