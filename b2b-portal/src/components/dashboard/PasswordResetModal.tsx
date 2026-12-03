import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
  LogIn,
} from 'lucide-react';
import {
  changePasswordCompanyApi,
  logoutCompanyApi,
  AuthApiError,
} from '../../services/authService';
import { toast } from '../../store/useToastStore';
import { HTTP_STATUS } from '../../constants/httpStatus';

export interface PasswordResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
}

export const PasswordResetModal: React.FC<PasswordResetModalProps> = ({
  isOpen,
  onClose,
  companyName,
}) => {
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [currentError, setCurrentError] = useState<string | null>(null);
  const [newError, setNewError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetFormState = useCallback(() => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setCurrentError(null);
    setNewError(null);
    setConfirmError(null);
    setApiError(null);
    setIsSubmitting(false);
    setIsSuccess(false);
    setSuccessMessage(null);
  }, []);

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    resetFormState();
    onClose();
  }, [isSubmitting, resetFormState, onClose]);

  const handleRelogin = async () => {
    try {
      await logoutCompanyApi();
    } catch {
      // Ignore network errors on logout cleanup
    }
    handleClose();
    navigate('/login');
  };

  // Escape key listener to close
  useEffect(() => {
    if (!isOpen || isSubmitting) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, handleClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  // Validation criteria checks
  const ruleMinLength = newPassword.length >= 10;
  const ruleUppercase = /[A-Z]/.test(newPassword);
  const ruleLowercase = /[a-z]/.test(newPassword);
  const ruleNumber = /[0-9]/.test(newPassword);
  const ruleSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const ruleDifferent = Boolean(
    newPassword && currentPassword && newPassword !== currentPassword
  );
  const ruleMatch = Boolean(
    newPassword && confirmPassword && newPassword === confirmPassword
  );

  const isPasswordValid =
    ruleMinLength && ruleUppercase && ruleLowercase && ruleNumber && ruleSpecial;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError(null);
    setCurrentError(null);
    setNewError(null);
    setConfirmError(null);

    let hasError = false;

    if (!currentPassword.trim()) {
      setCurrentError('Current password is required.');
      hasError = true;
    }

    if (!newPassword) {
      setNewError('New password is required.');
      hasError = true;
    } else if (!isPasswordValid) {
      setNewError('Password must meet all security requirements listed below.');
      hasError = true;
    } else if (currentPassword && newPassword === currentPassword) {
      setNewError('New password must be different from current password.');
      hasError = true;
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your new password.');
      hasError = true;
    } else if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      hasError = true;
    }

    if (hasError) {
      toast.error('Please fix the highlighted fields before submitting.', 'Validation Error');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await changePasswordCompanyApi({
        currentPassword: currentPassword.trim(),
        newPassword,
        confirmPassword,
      });

      const msg = res.message || 'Password updated successfully. Please sign in again with your new credentials.';
      setSuccessMessage(msg);
      toast.success(msg, 'Password Reset');
      setIsSuccess(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to update password. Please check your credentials.';
      setApiError(message);
      toast.error(message, 'Password Reset Failed');

      if (
        (err instanceof AuthApiError && err.statusCode === HTTP_STATUS.UNAUTHORIZED) ||
        message.toLowerCase().includes('current password')
      ) {
        setCurrentError('Current password is incorrect or session expired.');
      } else if (err instanceof AuthApiError && err.statusCode === HTTP_STATUS.BAD_REQUEST) {
        setNewError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="signout-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-reset-modal-title"
      onClick={(e) => {
        if (!isSubmitting && e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="signout-modal-dialog password-reset-dialog w-full">
        <div className="signout-modal-content p-5 sm:p-6 text-left">
          {/* SUCCESS MODAL STATE */}
          {isSuccess ? (
            <div className="flex flex-col items-center text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-4 shadow-sm animate-in zoom-in-95 duration-200">
                <CheckCircle2 size={32} />
              </div>

              <h2
                id="password-reset-modal-title"
                className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight"
              >
                Password Changed Successfully
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 mt-2 max-w-sm leading-relaxed">
                {successMessage ||
                  'Your password has been updated. Other active sessions and refresh tokens have been revoked. Please sign in again with your new credentials.'}
              </p>

              {companyName && (
                <div className="mt-3.5 px-3 py-1 bg-slate-50 rounded-lg border border-slate-100 text-[11px] font-medium text-slate-600">
                  Account: <span className="font-semibold text-slate-800">{companyName}</span>
                </div>
              )}

              <div className="w-full mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleRelogin}
                  className="w-full h-10 px-5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#6F2794] hover:bg-[#5B1F7A] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn size={15} />
                  <span>Sign In With New Password</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full h-9 px-4 rounded-xl font-semibold text-xs text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Continue to Dashboard
                </button>
              </div>
            </div>
          ) : (
            /* PASSWORD ENTRY FORM */
            <div>
              {/* Header Row */}
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF5FF] border border-[#E9D5FF] text-[#6F2794] flex items-center justify-center shrink-0">
                    <KeyRound size={18} />
                  </div>
                  <div>
                    <h2
                      id="password-reset-modal-title"
                      className="text-base font-bold text-slate-900 leading-tight"
                    >
                      Password Reset
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Update your account password securely
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X size={18} />
                </button>
              </div>

              {/* API Alert Banner if error exists */}
              {apiError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 animate-in fade-in">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                  <span>{apiError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* 1. Current Password */}
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Current Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="current-password"
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (currentError) setCurrentError(null);
                        if (apiError) setApiError(null);
                      }}
                      placeholder="Enter your current password"
                      autoComplete="current-password"
                      disabled={isSubmitting}
                      className={`w-full h-10 px-3 pr-10 text-xs rounded-xl border bg-slate-50/60 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all ${
                        currentError
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10'
                          : 'border-slate-200 focus:border-[#6F2794] focus:ring-2 focus:ring-[#6F2794]/10'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showCurrent ? 'Hide password' : 'Show password'}
                    >
                      {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {currentError && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{currentError}</span>
                    </p>
                  )}
                </div>

                {/* 2. New Password */}
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    New Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (newError) setNewError(null);
                        if (apiError) setApiError(null);
                      }}
                      placeholder="At least 10 characters"
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      className={`w-full h-10 px-3 pr-10 text-xs rounded-xl border bg-slate-50/60 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all ${
                        newError
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10'
                          : 'border-slate-200 focus:border-[#6F2794] focus:ring-2 focus:ring-[#6F2794]/10'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                    >
                      {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {newError && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{newError}</span>
                    </p>
                  )}

                  {/* Requirements checklist indicator */}
                  <div className="mt-2 p-2.5 bg-slate-50 border border-slate-100 rounded-xl space-y-1 text-[11px]">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Password Requirements:
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleMinLength ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleMinLength ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>10+ characters</span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleUppercase ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleUppercase ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>1 Uppercase (A-Z)</span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleLowercase ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleLowercase ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>1 Lowercase (a-z)</span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleNumber ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleNumber ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>1 Number (0-9)</span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleSpecial ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>1 Special char</span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          ruleDifferent ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        <Check
                          size={12}
                          className={ruleDifferent ? 'text-emerald-600' : 'text-slate-300'}
                        />
                        <span>Different from old</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Confirm Password */}
                <div>
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Confirm New Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (confirmError) setConfirmError(null);
                        if (apiError) setApiError(null);
                      }}
                      placeholder="Re-enter your new password"
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      className={`w-full h-10 px-3 pr-10 text-xs rounded-xl border bg-slate-50/60 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all ${
                        confirmError
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10'
                          : 'border-slate-200 focus:border-[#6F2794] focus:ring-2 focus:ring-[#6F2794]/10'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {confirmError && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{confirmError}</span>
                    </p>
                  )}
                  {confirmPassword && ruleMatch && !confirmError && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <Check size={12} className="shrink-0 text-emerald-600" />
                      <span>Passwords match</span>
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isSubmitting}
                    className="h-9 px-4 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-9 px-5 rounded-xl text-xs font-bold text-white bg-[#6F2794] hover:bg-[#5B1F7A] shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound size={14} />
                        <span>Update Password</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
