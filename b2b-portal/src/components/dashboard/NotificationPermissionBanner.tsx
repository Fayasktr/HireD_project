import React from 'react';
import { BellRing, ShieldAlert, X } from 'lucide-react';
import { isFirebaseConfigured } from '@/config/firebase';
import { useNotificationPermissionStore } from '@/hooks/useFcmNotifications';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Prompts the authenticated B2B user to enable browser notification popups
 * ONLY when Notification.permission is not yet granted.
 */
export const NotificationPermissionBanner: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { permission, isRequesting, isDismissed, requestPermission, dismissBanner } =
    useNotificationPermissionStore();

  if (
    !isAuthenticated ||
    !isFirebaseConfigured() ||
    isDismissed ||
    permission === 'granted' ||
    permission === 'unsupported'
  ) {
    return null;
  }

  const isDenied = permission === 'denied';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-purple-200 bg-white p-3.5 shadow-lg"
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            isDenied ? 'bg-amber-50 text-amber-600' : 'bg-[#F3E8FA] text-[#6F2794]'
          }`}
        >
          {isDenied ? <ShieldAlert size={16} /> : <BellRing size={16} />}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-900">
            {isDenied ? 'Browser notifications are blocked' : 'Enable real-time desktop alerts'}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
            {isDenied
              ? 'Click the site settings icon in your browser address bar and allow Notifications to receive instant popups.'
              : 'Get instant browser popups for trip updates, driver assignments, and credit alerts.'}
          </p>

          {!isDenied && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void requestPermission()}
                disabled={isRequesting}
                className="rounded-lg bg-[#6F2794] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#5A1F7A] disabled:opacity-60 cursor-pointer"
              >
                {isRequesting ? 'Requesting...' : 'Allow Notifications'}
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Not now
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss notification prompt"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
