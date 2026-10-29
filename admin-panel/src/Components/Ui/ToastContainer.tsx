import React, { useEffect } from 'react'
import { CheckCircle2, AlertCircle, Info, AlertTriangle, Edit3, Trash2, X } from 'lucide-react'
import { useToastStore, type ToastItem } from '@/Store/UseToastStore'

const TOAST_ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
  edit: Edit3,
  delete: Trash2,
}

const ToastMessage: React.FC<{ toast: ToastItem; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  const Icon = TOAST_ICONS[toast.type] || Info

  useEffect(() => {
    if (!toast.duration || toast.duration <= 0) return
    const timer = setTimeout(() => {
      onDismiss(toast.id)
    }, toast.duration)

    return () => clearTimeout(timer)
  }, [toast.id, toast.duration, onDismiss])

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`toast-card-item toast-${toast.type}`}
      style={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        backgroundColor: '#FFFFFF',
        borderRadius: '12px',
        boxShadow:
          '0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 6px -2px rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(15, 23, 42, 0.08)',
        position: 'relative',
        overflow: 'hidden',
        pointerEvents: 'auto',
      }}
    >
      <div className="toast-icon-wrap">
        <Icon size={16} strokeWidth={2.2} />
      </div>

      <div className="toast-body">
        {toast.title && <h4 className="toast-title">{toast.title}</h4>}
        <div className="toast-message">{toast.message}</div>
        {toast.details && toast.details.length > 0 && (
          <ul
            style={{
              margin: '6px 0 0 0',
              paddingLeft: '14px',
              fontSize: '11px',
              color: '#64748B',
            }}
          >
            {toast.details.map((detail, idx) => (
              <li key={idx} style={{ marginTop: '1px' }}>
                {detail}
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="toast-dismiss-btn"
        aria-label="Dismiss notification"
      >
        <X size={13} strokeWidth={2} />
      </button>

      {/* Auto-dismiss progress countdown indicator */}
      {toast.duration && toast.duration > 0 && (
        <div
          className="toast-progress-bar"
          style={{
            animation: `toast-progress ${toast.duration}ms linear forwards`,
          }}
        />
      )}
    </div>
  )
}

export const ToastContainer: React.FC = () => {
  const toasts = useToastStore((state) => state.toasts)
  const removeToast = useToastStore((state) => state.removeToast)

  if (toasts.length === 0) return null

  return (
    <>
      <style>{`
        @keyframes toast-progress {
          from { width: 100%; }
          to { width: 0%; }
        }
        @keyframes toast-slide-in {
          from {
            opacity: 0;
            transform: translateY(-8px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .toast-overlay-container {
          position: fixed;
          top: 24px;
          right: 24px;
          z-index: 99999;
          display: flex;
          flex-direction: column;
          gap: 10px;
          max-width: 380px;
          width: calc(100vw - 32px);
          pointer-events: none;
        }
        .toast-card-item {
          animation: toast-slide-in 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .toast-card-item.toast-success { border-left: 4px solid #10B981 !important; }
        .toast-card-item.toast-error { border-left: 4px solid #EF4444 !important; }
        .toast-card-item.toast-info { border-left: 4px solid #3B82F6 !important; }
        .toast-card-item.toast-warning { border-left: 4px solid #F59E0B !important; }
        .toast-card-item.toast-edit { border-left: 4px solid #6366F1 !important; }
        .toast-card-item.toast-delete { border-left: 4px solid #E11D48 !important; }
        .toast-icon-wrap {
          width: 26px;
          height: 26px;
          min-width: 26px;
          border-radius: 7px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .toast-success .toast-icon-wrap { background-color: #ECFDF5; color: #059669; }
        .toast-error .toast-icon-wrap { background-color: #FEF2F2; color: #DC2626; }
        .toast-info .toast-icon-wrap { background-color: #EFF6FF; color: #2563EB; }
        .toast-warning .toast-icon-wrap { background-color: #FFFBEB; color: #D97706; }
        .toast-edit .toast-icon-wrap { background-color: #EEF2FF; color: #4F46E5; }
        .toast-delete .toast-icon-wrap { background-color: #FFF1F2; color: #BE123C; }
        .toast-body {
          flex: 1;
          min-width: 0;
          padding-right: 4px;
        }
        .toast-title {
          font-size: 13.5px;
          font-weight: 600;
          letter-spacing: -0.1px;
          color: #0F172A;
          margin: 0 0 2px 0;
          line-height: 1.35;
        }
        .toast-message {
          font-size: 12.5px;
          line-height: 1.45;
          color: #334155;
          font-weight: 400;
          word-break: break-word;
          max-height: 160px;
          overflow-y: auto;
          margin: 0;
        }
        .toast-dismiss-btn {
          width: 20px;
          height: 20px;
          min-width: 20px;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          color: #94A3B8;
          cursor: pointer;
          transition: all 0.15s ease;
          margin-top: 1px;
          margin-right: -2px;
          flex-shrink: 0;
        }
        .toast-dismiss-btn:hover {
          background-color: #F1F5F9;
          color: #334155;
        }
        .toast-progress-bar {
          position: absolute;
          bottom: 0;
          left: 0;
          height: 2px;
          width: 100%;
        }
        .toast-success .toast-progress-bar { background-color: #10B981; }
        .toast-error .toast-progress-bar { background-color: #EF4444; }
        .toast-info .toast-progress-bar { background-color: #3B82F6; }
        .toast-warning .toast-progress-bar { background-color: #F59E0B; }
        .toast-edit .toast-progress-bar { background-color: #6366F1; }
        .toast-delete .toast-progress-bar { background-color: #E11D48; }
      `}</style>
      <div className="toast-overlay-container" aria-label="Notifications">
        {toasts.map((t) => (
          <ToastMessage key={t.id} toast={t} onDismiss={removeToast} />
        ))}
      </div>
    </>
  )
}

export default ToastContainer
