import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Mail,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { InputField, Button, InfoNotice } from './ui';
import { HeaderLogo } from './HeaderLogo';
import {
  requestForgotPasswordApi,
  AuthApiError,
  type ForgotPasswordPayload,
} from '../services/authService';

// RFC-compliant email regex ensuring proper corporate syntax
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .regex(EMAIL_REGEX, 'Please enter a valid email address (e.g. partner@example.com).'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const ForgotPasswordForm: React.FC = () => {
  const navigate = useNavigate();
  const [honeypot, setHoneypot] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
    },
  });

  const forgotMutation = useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => requestForgotPasswordApi(payload),
    onSuccess: () => {
      // Exactly identical neutral confirmation for EVERY 200 response (prevents account enumeration)
      setIsSuccess(true);
    },
    onError: (error: unknown) => {
      const authErr = error as AuthApiError;

      // Spec: A honeypot trigger is intentionally returned as a generic 401 error.
      // Show generic retry message rather than exposing bot detection.
      let message = 'Unable to process your request at this time. Please try again.';
      if (authErr?.statusCode === 401) {
        message = 'Unable to process your request at this time. Please try again.';
      } else if (authErr?.message) {
        message = authErr.message;
      }

      setError('root', { message });

      if (authErr?.fieldErrors?.email) {
        setError('email', { message: authErr.fieldErrors.email });
      }
    },
  });

  const onSubmit = (data: ForgotPasswordFormValues) => {
    clearErrors('root');

    // Normalize email with trim().toLowerCase() as specified
    const normalizedEmail = data.email.trim().toLowerCase();

    forgotMutation.mutate({
      email: normalizedEmail,
      clientTimestamp: new Date().toISOString(),
      _hp_company_url: honeypot || '',
    });
  };

  const handleRetry = () => {
    clearErrors('root');
    const currentEmail = getValues('email');
    if (currentEmail) {
      onSubmit({ email: currentEmail });
    }
  };

  return (
    <div className="activation-card-container">
      <div className="activation-card forgot-password-card">
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>

            <h2 className="success-title">Check Your Email</h2>

            {/* Exact neutral message mandated by specification to prevent account enumeration */}
            <p className="success-desc">
              If an account is associated with this email, password reset instructions have been sent.
            </p>

            <div className="reset-notice-box">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  The single-use link will expire shortly for security. Any previous reset links have been superseded.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 w-full mt-4">
              <Button
                type="button"
                variant="primary"
                rightIcon={<ArrowRight size={16} />}
                onClick={() => navigate('/login')}
              >
                Back to Sign In
              </Button>

              <button
                type="button"
                className="btn-link-subtle self-center"
                onClick={() => {
                  setIsSuccess(false);
                  reset();
                }}
              >
                Send to another email
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="card-header">
              <div className="mobile-brand-logo">
                <HeaderLogo />
              </div>
              <div className="setup-badge-row">
                <span className="setup-step-pill">
                  <KeyRound size={12} className="inline mr-1" />
                  Account Recovery
                </span>
              </div>
              <h2 className="card-title">Reset Password</h2>
              <p className="card-subtitle">
                Enter your company account email address. We will send a secure single-use link to reset your credentials.
              </p>
            </header>

            {errors.root?.message && (
              <div className="form-alert-error" role="alert">
                <AlertCircle size={16} className="alert-icon" />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <span>{errors.root.message}</span>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 text-xs font-semibold underline text-rose-700 hover:text-rose-900 cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    Retry
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="activation-form" noValidate>
              {/* Visually hidden, non-focusable Honeypot Field */}
              <div
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  opacity: 0,
                  height: 0,
                  width: 0,
                  overflow: 'hidden',
                  pointerEvents: 'none',
                }}
                aria-hidden="true"
              >
                <label htmlFor="_hp_company_url">Do not fill this field</label>
                <input
                  id="_hp_company_url"
                  type="text"
                  name="_hp_company_url"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* Field 1: Corporate Email Address */}
              <InputField
                id="forgot-email"
                label="Corporate Email ID"
                type="email"
                placeholder="partner@company.com"
                prefixIcon={<Mail size={18} />}
                autoComplete="email"
                error={errors.email?.message}
                helperText="We'll send password reset instructions to this address."
                {...register('email')}
              />

              {/* Action Button: Send Reset Link */}
              <Button
                type="submit"
                variant="primary"
                isLoading={forgotMutation.isPending || isSubmitting}
                rightIcon={<ArrowRight size={16} />}
              >
                Send Reset Link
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
              Zero-enumeration security: For your protection, confirmation is identical whether or not an active account exists.
            </InfoNotice>
          </>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordForm;
