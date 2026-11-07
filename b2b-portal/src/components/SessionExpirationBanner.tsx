import React from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { SESSION_EXPIRED_MESSAGE } from '../services/sessionExpirationManager';
import { AlertCircle } from 'lucide-react';

export const SessionExpirationBanner: React.FC = () => {
  const sessionExpiredWarning = useAuthStore((state) => state.sessionExpiredWarning);
  const accountSuspended = useAuthStore((state) => state.accountSuspended);
  const expirationMessage = useAuthStore((state) => state.expirationWarningMessage);
  const suspendedMessage = useAuthStore((state) => state.accountSuspendedMessage);

  const isVisible = sessionExpiredWarning || (accountSuspended && Boolean(suspendedMessage));
  const message = suspendedMessage || expirationMessage || SESSION_EXPIRED_MESSAGE;
  const isSuspension = Boolean(accountSuspended && suspendedMessage);

  if (!isVisible) {
    return null;
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid={isSuspension ? 'account-suspended-banner' : 'session-expiration-banner'}
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-lg px-4 pointer-events-auto"
      style={{
        position: 'fixed',
        top: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        width: '100%',
        maxWidth: '560px',
        padding: '0 16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          backgroundColor: '#fffbeb',
          border: '1px solid #fde68a',
          color: '#92400e',
          padding: '14px 20px',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          fontWeight: 500,
          fontSize: '14px',
          textAlign: 'center',
        }}
      >
        <AlertCircle size={18} style={{ color: '#d97706', flexShrink: 0 }} />
        <span>{message}</span>
      </div>
    </div>
  );
};

export default SessionExpirationBanner;

