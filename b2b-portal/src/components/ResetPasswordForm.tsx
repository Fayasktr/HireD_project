import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  Loader2,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import { InputField, Button, InfoNotice } from './ui';
import { HeaderLogo } from './HeaderLogo';
import {
  verifyResetTokenApi,
  resetPasswordApi,
  AuthApiError,
  type ResetPasswordPayload,
} from '../services/authService';

// Backend policy enforcement:
// - At least 10 characters
// - At least one uppercase letter (A-Z)
// - At least one lowercase letter (a-z)
// - At least one number (0-9)
// - At least one special character
// - Confirmation must exactly match
const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters.')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter (A-Z).')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter (a-z).')
      .regex(/[0-9]/, 'New password must contain at least one number (0-9).')
      .regex(
        /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/,
        'New password must contain at least one special character (!@#$%^&*).'
      ),
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match. Please verify your confirmation.',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const ResetPasswordForm: React.FC = () => {
  const navigate = useNavigate();

  // 1. Read token parameter once into in-memory component state
  const [token, setToken] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('token')?.trim() || '';
    } catch {
      return '';
    }
  });

  // 2. Immediately remove query string from URL with history.replaceState
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // 3. Apply no-referrer policy while this page is mounted
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
    return () => {
      try {
        document.head.removeChild(meta);
      } catch {
        // Safe cleanup
      }
    };
  }, []);

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState(
    'Password has been reset successfully. Please log in with your new password.'
  );

  // Auto-redirect to /login on success
  useEffect(() => {
    if (isSuccess) {
      const timer = setTimeout(() => {
        navigate('/login');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isSuccess, navigate]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onChange',
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordVal = useWatch({ control, name: 'newPassword' }) || '';
  const confirmPasswordVal = useWatch({ control, name: 'confirmPassword' }) || '';

  // Real-time security criteria verification
  const reqLength = newPasswordVal.length >= 10;
  const reqUpper = /[A-Z]/.test(newPasswordVal);
  const reqLower = /[a-z]/.test(newPasswordVal);
  const reqNumber = /[0-9]/.test(newPasswordVal);
  const reqSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPasswordVal);
  const reqMatch = Boolean(
    newPasswordVal && confirmPasswordVal && newPasswordVal === confirmPasswordVal
  );

  const passedCriteriaCount = [
    reqLength,
    reqUpper,
    reqLower,
    reqNumber,
    reqSpecial,
    reqMatch,
  ].filter(Boolean).length;

  // Step B: Verify Reset Token before showing password form
  // Token is verified via POST, kept strictly in-memory without logging or route leaks
  const verifyTokenQuery = useQuery({
    queryKey: ['verifyResetToken'],
    queryFn: () => verifyResetTokenApi({ token }),
    enabled: Boolean(token) && !isSuccess,
    retry: false,
    staleTime: Infinity,
  });

  // Step C: Execute Reset Password Mutation
  const resetMutation = useMutation({
    mutationFn: (values: Omit<ResetPasswordPayload, 'token'>) =>
      resetPasswordApi({
        token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
        clientTimestamp: new Date().toISOString(),
      }),
    onSuccess: (response) => {
      // Clear sensitive form fields and token
      reset();
      setToken('');

      setSuccessMessage(
        response.message ||
          'Password has been reset successfully. Please log in with your new password.'
      );
      setIsSuccess(true);
    },
    onError: (error: unknown) => {
      const authErr = error as AuthApiError;
      const message =
        authErr?.message ||
        'Unable to reset password. Please ensure your new password meets all security rules.';

      // Keep user on the form and display backend message (e.g. password reuse rejection)
      setError('root', { message });

      if (authErr?.fieldErrors) {
        if (authErr.fieldErrors.newPassword) {
          setError('newPassword', { message: authErr.fieldErrors.newPassword });
        }
        if (authErr.fieldErrors.confirmPassword) {
          setError('confirmPassword', { message: authErr.fieldErrors.confirmPassword });
        }
      }
    },
  });

  const onSubmit = (data: ResetPasswordFormValues) => {
    clearErrors('root');
    resetMutation.mutate(data);
  };

  // Case 0: Successful password reset state (Evaluated FIRST so clearing token doesn't trigger "Missing Token" state)
  if (isSuccess) {
    return (
      <div className="activation-card-container">
        <div className="activation-card reset-password-card">
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">Password Reset Complete</h2>
            <p className="success-desc">
              {successMessage}
            </p>

            <div className="reset-notice-box">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Global Session Revocation Active:</strong> All active sessions and refresh cookies across devices have been revoked.
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => navigate('/login')}
            >
              Proceed to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Case 1: Token absent in URL on mount
  if (!token) {
    return (
      <div className="activation-card-container">
        <div className="activation-card">
          <header className="card-header">
            <div className="mobile-brand-logo">
              <HeaderLogo />
            </div>
            <div className="setup-badge-row">
              <span className="setup-step-pill bg-rose-50 text-rose-700 border-rose-200">
                <ShieldAlert size={12} className="inline mr-1" />
                Missing Token
              </span>
            </div>
            <h2 className="card-title">Invalid Reset Link</h2>
            <p className="card-subtitle">
              No reset token was found in the link. Please request a new password reset email.
            </p>
          </header>

          <div className="form-alert-error" role="alert">
            <AlertCircle size={16} className="alert-icon" />
            <span>Missing or already-consumed password reset token.</span>
          </div>

          <div className="flex flex-col gap-2.5 w-full mt-4">
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => navigate('/forgot-password')}
            >
              Request Password Reset
            </Button>
            <button
              type="button"
              className="btn-link-subtle self-center"
              onClick={() => navigate('/login')}
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: In-flight verification
  if (verifyTokenQuery.isLoading) {
    return (
      <div className="activation-card-container">
        <div className="activation-card text-center py-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 mb-4 animate-pulse">
            <Loader2 size={30} className="animate-spin" />
          </div>
          <h2 className="card-title text-xl">Verifying Reset Token</h2>
          <p className="card-subtitle text-sm text-slate-500 mt-2">
            Validating single-use security credentials with HireD servers...
          </p>
        </div>
      </div>
    );
  }

  // Case 3: Token is invalid, expired, or data.valid is false
  const isTokenValid =
    verifyTokenQuery.data?.success &&
    verifyTokenQuery.data?.data?.valid === true;

  if (verifyTokenQuery.isError || !isTokenValid) {
    const errorMsg =
      verifyTokenQuery.data?.message ||
      (verifyTokenQuery.error as AuthApiError)?.message ||
      'This password reset link is invalid, has expired, or has already been used.';

    return (
      <div className="activation-card-container">
        <div className="activation-card">
          <header className="card-header">
            <div className="mobile-brand-logo">
              <HeaderLogo />
            </div>
            <div className="setup-badge-row">
              <span className="setup-step-pill bg-rose-50 text-rose-700 border-rose-200">
                <ShieldAlert size={12} className="inline mr-1" />
                Link Inactive
              </span>
            </div>
            <h2 className="card-title">Invalid or Expired Link</h2>
            <p className="card-subtitle">
              This password reset link is invalid, has passed its time limit, or was superseded by a newer request.
            </p>
          </header>

          <div className="form-alert-error" role="alert">
            <AlertCircle size={16} className="alert-icon" />
            <span>{errorMsg}</span>
          </div>

          <div className="flex flex-col gap-2.5 w-full mt-4">
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => navigate('/forgot-password')}
            >
              Request a New Link
            </Button>
            <button
              type="button"
              className="btn-link-subtle self-center"
              onClick={() => navigate('/login')}
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const maskedEmail = verifyTokenQuery.data?.data?.maskedEmail;

  return (
    <div className="activation-card-container">
      <div className="activation-card reset-password-card">
        <header className="card-header">
          <div className="mobile-brand-logo">
            <HeaderLogo />
          </div>
          <div className="setup-badge-row">
            <span className="setup-step-pill">
              <KeyRound size={12} className="inline mr-1" />
              Secure Password Reset
            </span>
          </div>
          <h2 className="card-title">Choose New Password</h2>
          <p className="card-subtitle">
            Set a new permanent corporate password to restore access to your HireD account.
          </p>

          {maskedEmail && (
            <div className="company-context-pill">
              <Mail size={13} className="text-indigo-600 mr-1.5" />
              <span className="text-slate-600 font-medium">Account:</span>
              <span className="font-semibold text-slate-800 ml-1">{maskedEmail}</span>
            </div>
          )}
        </header>

        {errors.root?.message && (
          <div className="form-alert-error" role="alert">
            <AlertCircle size={16} className="alert-icon" />
            <span>{errors.root.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="activation-form" noValidate>
          {/* Field 1: New Password */}
          <InputField
            id="reset-new-password"
            label="New Password"
            type={showNewPassword ? 'text' : 'password'}
            placeholder="Enter new permanent password"
            prefixIcon={<Lock size={18} />}
            autoComplete="new-password"
            error={errors.newPassword?.message}
            suffixAction={
              <button
                type="button"
                className="btn-toggle-password"
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
            {...register('newPassword')}
          />

          {/* Security Requirements Checklist & Real-time Strength Meter */}
          <div className="password-checklist-box">
            <div className="checklist-header">
              <span className="checklist-title">Security Requirements:</span>
              <span className="checklist-count text-xs font-semibold">
                {passedCriteriaCount}/6 satisfied
              </span>
            </div>

            <div className="strength-meter-bar">
              <div
                className={`strength-fill ${
                  passedCriteriaCount <= 2
                    ? 'strength-weak'
                    : passedCriteriaCount <= 4
                    ? 'strength-medium'
                    : 'strength-strong'
                }`}
                style={{ width: `${(passedCriteriaCount / 6) * 100}%` }}
              />
            </div>

            <div className="checklist-grid">
              <div className={`check-item ${reqLength ? 'check-pass' : ''}`}>
                {reqLength ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>10+ characters</span>
              </div>
              <div className={`check-item ${reqUpper ? 'check-pass' : ''}`}>
                {reqUpper ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>Uppercase (A-Z)</span>
              </div>
              <div className={`check-item ${reqLower ? 'check-pass' : ''}`}>
                {reqLower ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>Lowercase (a-z)</span>
              </div>
              <div className={`check-item ${reqNumber ? 'check-pass' : ''}`}>
                {reqNumber ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>Number (0-9)</span>
              </div>
              <div className={`check-item ${reqSpecial ? 'check-pass' : ''}`}>
                {reqSpecial ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>Special symbol (!@#$)</span>
              </div>
              <div className={`check-item ${reqMatch ? 'check-pass' : ''}`}>
                {reqMatch ? (
                  <Check size={12} className="check-icon-pass" />
                ) : (
                  <X size={12} className="check-icon-fail" />
                )}
                <span>Passwords match</span>
              </div>
            </div>
          </div>

          {/* Field 2: Confirm Password */}
          <InputField
            id="reset-confirm-password"
            label="Confirm New Password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Re-enter new password"
            prefixIcon={<Lock size={18} />}
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            suffixAction={
              <button
                type="button"
                className="btn-toggle-password"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
            {...register('confirmPassword')}
          />

          {/* Action Button: Reset Password - Disabled during duplicate submissions */}
          <Button
            type="submit"
            variant="primary"
            isLoading={resetMutation.isPending || isSubmitting}
            rightIcon={<ShieldCheck size={16} />}
          >
            Reset Password
          </Button>
        </form>

        {/* Back to Sign In Link */}
        <div className="card-back-row">
          <button
            type="button"
            className="btn-link-subtle"
            onClick={() => navigate('/login')}
          >
            <ArrowLeft size={14} className="inline mr-1" />
            Return to Login
          </button>
        </div>

        {/* Security Notice */}
        <InfoNotice
          icon={<ShieldCheck size={15} />}
          className="partner-security-notice"
        >
          For your protection, all active sessions and refresh cookies across devices will be immediately invalidated.
        </InfoNotice>
      </div>
    </div>
  );
};

export default ResetPasswordForm;
