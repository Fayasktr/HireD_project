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
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { InputField, Button } from './ui';
import { HeaderLogo } from './HeaderLogo';
import {
  requestForgotPasswordApi,
  AuthApiError,
  type ForgotPasswordPayload,
} from '../services/authService';
import { HTTP_STATUS } from '../constants/httpStatus';

// RFC-compliant email regex ensuring proper corporate syntax
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

const RESEND_COOLDOWN_SECONDS = 60;
const MAX_RESEND_RETRIES = 3;

const forgotPasswordSchema = z.object({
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
      if (authErr?.statusCode === HTTP_STATUS.UNAUTHORIZED) {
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
      <div
        className={`activation-card forgot-password-card ${
          isSuccess ? 'forgot-password-success-card' : ''
        }`}
      >
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={26} />
            </div>

            <h2 className="success-title">Check Your Email</h2>

            <p className="success-desc">
              If an account is associated with{' '}
              <strong className="text-slate-800 font-semibold break-words">
                {submittedEmail || 'this email'}
              </strong>
              , password reset instructions have been sent.
            </p>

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

            <div className="flex flex-col gap-2 w-full mt-1">
              <Button
                type="button"
                variant="primary"
                rightIcon={<ArrowRight size={14} />}
                onClick={() => navigate('/login')}
                className="w-full"
              >
                Back to Sign In
              </Button>

              <div className="resend-action-row">
                {resendCount >= MAX_RESEND_RETRIES ? (
                  <span className="text-amber-700 font-medium">
                    Maximum 3 resend attempts reached. Please check your spam folder or contact support.
                  </span>
                ) : countdown > 0 ? (
                  <span>
                    Didn't receive the email?{' '}
                    <span className="text-slate-700 font-medium">Resend in {countdown}s</span>
                  </span>
                ) : (
                  <span>
                    Didn't receive the email?{' '}
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={forgotMutation.isPending}
                      className="btn-inline-resend"
                    >
                      {forgotMutation.isPending ? (
                        <>
                          <Loader2 size={12} className="animate-spin inline mr-1" />
                          <span>Resending...</span>
                        </>
                      ) : (
                        'Resend email'
                      )}
                    </button>
                  </span>
                )}
              </div>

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
              <h2 className="card-title">Reset Password</h2>
              <p className="card-subtitle">
                Enter your corporate email address to receive password reset instructions.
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
          </>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordForm;
