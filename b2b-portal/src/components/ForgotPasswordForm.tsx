import React, { useState, useEffect } from 'react';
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
  Clock,
  RotateCw,
  Loader2,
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

const RESEND_COOLDOWN_SECONDS = 60;
const MAX_RESEND_RETRIES = 3;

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
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resendCount, setResendCount] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // 60-second cooldown timer for resend email
  useEffect(() => {
    if (!isSuccess || countdown <= 0) return;

    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isSuccess, countdown]);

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

      if (!isSuccess) {
        setError('root', { message });

        if (authErr?.fieldErrors?.email) {
          setError('email', { message: authErr.fieldErrors.email });
        }
      } else {
        setResendFeedback({
          type: 'error',
          message,
        });
      }
    },
  });

  const onSubmit = (data: ForgotPasswordFormValues) => {
    clearErrors('root');
    setResendFeedback(null);

    // Normalize email with trim().toLowerCase() as specified
    const normalizedEmail = data.email.trim().toLowerCase();
    setSubmittedEmail(normalizedEmail);

    forgotMutation.mutate(
      {
        email: normalizedEmail,
        clientTimestamp: new Date().toISOString(),
        _hp_company_url: honeypot || '',
      },
      {
        onSuccess: () => {
          setIsSuccess(true);
          setCountdown(RESEND_COOLDOWN_SECONDS);
          setResendCount(0);
          setResendFeedback(null);
        },
      }
    );
  };

  const handleRetry = () => {
    clearErrors('root');
    const currentEmail = getValues('email');
    if (currentEmail) {
      onSubmit({ email: currentEmail });
    }
  };

  const handleResend = () => {
    if (
      !submittedEmail ||
      countdown > 0 ||
      resendCount >= MAX_RESEND_RETRIES ||
      forgotMutation.isPending
    ) {
      return;
    }

    setResendFeedback(null);

    forgotMutation.mutate(
      {
        email: submittedEmail,
        clientTimestamp: new Date().toISOString(),
        _hp_company_url: honeypot || '',
      },
      {
        onSuccess: () => {
          setResendCount((prev) => prev + 1);
          setCountdown(RESEND_COOLDOWN_SECONDS);
          setResendFeedback({
            type: 'success',
            message: 'A fresh reset link has been dispatched to your email address.',
          });
        },
        onError: (err: unknown) => {
          const authErr = err as AuthApiError;
          setResendFeedback({
            type: 'error',
            message: authErr?.message || 'Failed to resend reset email. Please try again.',
          });
        },
      }
    );
  };

  const handleSendToAnotherEmail = () => {
    setIsSuccess(false);
    setSubmittedEmail('');
    setResendCount(0);
    setCountdown(RESEND_COOLDOWN_SECONDS);
    setResendFeedback(null);
    clearErrors();
    reset();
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
              If an account is associated with{' '}
              {submittedEmail ? (
                <strong className="text-slate-800 break-all">{submittedEmail}</strong>
              ) : (
                'this email'
              )}
              , password reset instructions have been sent.
            </p>

            <div className="reset-notice-box">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  The single-use link will expire shortly for security. Any previous reset links have been superseded.
                </span>
              </div>
            </div>

            {/* Resend Email Box with 60s Timer & Max 3 Retries */}
            <div className="resend-email-box" aria-live="polite">
              {resendFeedback && (
                <div
                  className={`resend-feedback-alert ${
                    resendFeedback.type === 'success' ? 'feedback-success' : 'feedback-error'
                  }`}
                  role="status"
                >
                  {resendFeedback.type === 'success' ? (
                    <CheckCircle2 size={15} className="shrink-0" />
                  ) : (
                    <AlertCircle size={15} className="shrink-0" />
                  )}
                  <span>{resendFeedback.message}</span>
                </div>
              )}

              <div className="resend-button-row">
                <button
                  type="button"
                  className="btn-resend-email"
                  onClick={handleResend}
                  disabled={
                    countdown > 0 ||
                    resendCount >= MAX_RESEND_RETRIES ||
                    forgotMutation.isPending
                  }
                  aria-label={
                    resendCount >= MAX_RESEND_RETRIES
                      ? 'Maximum resend limit reached'
                      : countdown > 0
                      ? `Resend email available in ${countdown} seconds`
                      : 'Resend password reset email'
                  }
                >
                  {forgotMutation.isPending ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Resending Link...</span>
                    </>
                  ) : countdown > 0 ? (
                    <>
                      <Clock size={14} />
                      <span>Resend Email in {countdown}s</span>
                    </>
                  ) : resendCount >= MAX_RESEND_RETRIES ? (
                    <>
                      <AlertCircle size={14} />
                      <span>Resend Limit Reached</span>
                    </>
                  ) : (
                    <>
                      <RotateCw size={14} />
                      <span>Resend Email</span>
                    </>
                  )}
                </button>
              </div>

              <p className="resend-attempts-info">
                {resendCount >= MAX_RESEND_RETRIES ? (
                  <span className="text-amber-700 font-medium">
                    Maximum 3 resend attempts reached. Please check your spam folder or contact support.
                  </span>
                ) : (
                  <span>
                    Didn't receive the email?{' '}
                    {countdown > 0 ? (
                      <span className="text-slate-500">
                        Resend available in <strong className="text-slate-700">{countdown}s</strong> ({MAX_RESEND_RETRIES - resendCount} of {MAX_RESEND_RETRIES} attempts left).
                      </span>
                    ) : (
                      <span className="text-slate-600">
                        You have <strong className="text-indigo-600">{MAX_RESEND_RETRIES - resendCount}</strong> of {MAX_RESEND_RETRIES} resend attempts remaining.
                      </span>
                    )}
                  </span>
                )}
              </p>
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
                onClick={handleSendToAnotherEmail}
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
