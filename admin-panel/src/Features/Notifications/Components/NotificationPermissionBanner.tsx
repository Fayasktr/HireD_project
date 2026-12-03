import React from 'react'
import { BellRing, ShieldAlert, X } from 'lucide-react'
import { isFirebaseConfigured } from '@/Lib/Firebase'
import { useNotificationPermissionStore } from '@/Features/Notifications/Hooks/useFcmNotifications'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'

/**
 * Prompts the authenticated Admin user to enable Chrome/browser notification popups
 * ONLY when Notification.permission is not yet granted.
 */
export const NotificationPermissionBanner: React.FC = () => {
  const admin = useAuthStore((state) => state.admin)
  const isAuthenticated = Boolean(admin)
  const { permission, isRequesting, isDismissed, requestPermission, dismissBanner } =
    useNotificationPermissionStore()

  if (
    !isAuthenticated ||
    !isFirebaseConfigured() ||
    isDismissed ||
    permission === 'granted' ||
    permission === 'unsupported'
  ) {
    return null
  }

  const isDenied = permission === 'denied'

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
              ? 'Click the site settings icon in your browser address bar and allow Notifications to receive instant Chrome popups.'
              : 'Get instant Chrome popups for new orders, driver KYC submissions, approvals, and trip alerts.'}
          </p>

          {!isDenied && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void requestPermission()}
                disabled={isRequesting}
                className="cursor-pointer rounded-lg bg-[#6F2794] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#5A1F7A] disabled:opacity-60"
              >
                {isRequesting ? 'Enabling...' : 'Enable Notifications'}
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                className="cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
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
          className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
