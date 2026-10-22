import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { useToastStore, type ToastItem, type ToastType } from '../../store/useToastStore';

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ toast, onDismiss }) => {
  const duration = toast.duration ?? 5000;
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (duration <= 0) return;

    const intervalTime = 50;
    const step = (intervalTime / duration) * 100;

    const timer = setInterval(() => {
      if (!isPaused) {
        setProgress((prev) => {
          if (prev <= step) {
            clearInterval(timer);
            onDismiss(toast.id);
            return 0;
          }
          return prev - step;
        });
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [duration, isPaused, onDismiss, toast.id]);

  const getStyleConfig = (type: ToastType) => {
    switch (type) {
      case 'success':
        return {
          icon: CheckCircle2,
          iconColor: '#059669',
          iconBg: 'bg-emerald-50 text-emerald-600',
          borderColor: 'border-emerald-200/90',
          progressBarColor: 'bg-emerald-500',
          badgeText: 'Success',
          badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'error':
        return {
          icon: AlertCircle,
          iconColor: '#DC2626',
          iconBg: 'bg-rose-50 text-rose-600',
          borderColor: 'border-rose-200/90',
          progressBarColor: 'bg-rose-500',
          badgeText: 'Error',
          badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      case 'warning':
        return {
          icon: AlertTriangle,
          iconColor: '#D97706',
          iconBg: 'bg-amber-50 text-amber-600',
          borderColor: 'border-amber-200/90',
          progressBarColor: 'bg-amber-500',
          badgeText: 'Warning',
          badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        };
      case 'info':
      default:
        return {
          icon: Info,
          iconColor: '#2563EB',
          iconBg: 'bg-blue-50 text-blue-600',
          borderColor: 'border-blue-200/90',
          progressBarColor: 'bg-blue-500',
          badgeText: 'Notice',
          badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        };
    }
  };

  const config = getStyleConfig(toast.type);
  const IconComponent = config.icon;

  return (
    <div
      role="alert"
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`relative overflow-hidden pointer-events-auto bg-white/95 backdrop-blur-md rounded-lg border ${config.borderColor} shadow-lg transition-all duration-300 transform translate-y-0 opacity-100 hover:shadow-xl`}
      style={{
        boxShadow:
          '0 8px 20px -4px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.05), 0 0 0 1px rgba(15, 23, 42, 0.06)',
      }}
    >
      <div className="p-2.5 sm:p-3 flex items-start gap-2.5">
        {/* Type Icon */}
        <div
          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${config.iconBg}`}
        >
          <IconComponent size={14} style={{ color: config.iconColor }} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <h4 className="text-xs font-semibold text-slate-900 truncate">
              {toast.title}
            </h4>
            <span
              className={`inline-flex px-1 py-0.2 text-[9px] font-semibold rounded uppercase border ${config.badgeClass}`}
            >
              {config.badgeText}
            </span>
          </div>

          {toast.message && (
            <p className="text-[11.5px] text-slate-600 leading-snug break-words">
              {toast.message}
            </p>
          )}

          {/* Detailed field errors or bullet points if present */}
          {toast.details && toast.details.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 bg-slate-50/80 rounded-md p-1.5 border border-slate-100">
              {toast.details.map((detail, idx) => (
                <li
                  key={idx}
                  className="text-[11px] text-slate-700 flex items-start gap-1 leading-tight"
                >
                  <span className="text-rose-500 font-bold">•</span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-0.5 rounded transition-colors shrink-0"
          aria-label="Dismiss notification"
        >
          <X size={13} />
        </button>
      </div>

      {/* Progress Bar indicator */}
      {duration > 0 && (
        <div className="w-full bg-slate-100 h-0.5 overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ease-linear ${config.progressBarColor}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);

  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notifications"
      className="fixed top-5 right-5 z-[99999] flex flex-col gap-2 max-w-[350px] w-full pointer-events-none px-3 sm:px-0"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} toast={item} onDismiss={removeToast} />
      ))}
    </aside>
  );
};

export default ToastContainer;
