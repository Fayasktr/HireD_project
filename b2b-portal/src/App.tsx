import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompanyLoginPage } from './pages/CompanyLoginPage';
import { CompanyDashboardPage } from './pages/CompanyDashboardPage';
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

          {/* Forward Page: Company Operations Dashboard */}
          <Route path="/dashboard" element={<CompanyDashboardPage />} />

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
