import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { InputField, Button } from './ui';
import { HeaderLogo } from './HeaderLogo';
import {
  verifyResetTokenApi,
  resetPasswordApi,
  AuthApiError,
  type ResetPasswordPayload,
} from '../services/authService';

const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter (A-Z).')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter (a-z).')
      .regex(/[0-9]/, 'Password must contain at least one number (0-9).')
      .regex(
        /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/,
        'Password must contain at least one special character.'
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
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
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  // Step B: Verify Reset Token before showing password form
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

  // Case 0: Successful password reset state
  if (isSuccess) {
    return (
      <div className="activation-card-container">
        <div className="activation-card">
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">Password Reset Complete</h2>
            <p className="success-desc">
              {successMessage}
            </p>

            <Button
              type="button"
              variant="primary"
              onClick={() => navigate('/login')}
            >
              Back to Login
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
            <h2 className="card-title">Invalid Reset Link</h2>
            <p className="card-subtitle">
              No reset token was found in the link. Please request a new password reset link.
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
              onClick={() => navigate('/forgot-password')}
            >
              Request New Link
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
          <h2 className="card-title text-xl justify-center">Verifying Link</h2>
          <p className="card-subtitle text-sm text-slate-500 mt-2">
            Please wait while we verify your reset link...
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
            <h2 className="card-title">Invalid or Expired Link</h2>
            <p className="card-subtitle">
              This password reset link is invalid or has expired.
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
              onClick={() => navigate('/forgot-password')}
            >
              Request New Link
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

  return (
    <div className="activation-card-container">
      <div className="activation-card reset-password-card">
        <header className="card-header">
          <div className="mobile-brand-logo">
            <HeaderLogo />
          </div>
          <h2 className="card-title">Reset Password</h2>
          <p className="card-subtitle">
            Enter your new password below.
          </p>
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
            placeholder="Enter new password"
            prefixIcon={<Lock size={18} />}
            autoComplete="new-password"
            helperText="Must be at least 10 characters with uppercase, lowercase, number & symbol"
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

          {/* Field 2: Confirm Password */}
          <InputField
            id="reset-confirm-password"
            label="Confirm Password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Confirm new password"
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

          {/* Action Button: Reset Password */}
          <Button
            type="submit"
            variant="primary"
            isLoading={resetMutation.isPending || isSubmitting}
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
            Back to login
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordForm;
