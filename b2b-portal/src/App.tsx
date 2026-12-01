import React, { useState, useEffect } from 'react';
import { BrowserRouter, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from './routes';
import { ErrorBoundary } from './components/error';
import { ToastContainer } from './components/ui/ToastContainer';
import { useSessionRestore } from './hooks/useSessionRestore';
import { useFcmNotifications } from './hooks/useFcmNotifications';
import {
  registerQueryClient,
  setSessionExpirationNavigateHandler,
} from './services/sessionExpirationManager';
import { SessionExpirationBanner } from './components/SessionExpirationBanner';
import { NotificationPermissionBanner } from './components/dashboard/NotificationPermissionBanner';
import './App.css';

const AppInitializer: React.FC<{ queryClient: QueryClient }> = ({ queryClient }) => {
  const navigate = useNavigate();

  useEffect(() => {
    registerQueryClient(queryClient);
    setSessionExpirationNavigateHandler((targetPath) => {
      navigate(targetPath, { replace: true });
    });

    return () => {
      registerQueryClient(null);
      setSessionExpirationNavigateHandler(null);
    };
  }, [queryClient, navigate]);

  useSessionRestore();
  useFcmNotifications();

  return (
    <>
      <SessionExpirationBanner />
      <NotificationPermissionBanner />
      <AppRoutes />
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            refetchOnMount: false,
          },
        },
      })
  );

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppInitializer queryClient={queryClient} />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
