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
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { InputField, Button, InfoNotice } from './ui';
import { HeaderLogo } from './HeaderLogo';
import {
  requestForgotPasswordApi,
  AuthApiError,
} from '../services/authService';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Corporate email address is required.')
    .regex(EMAIL_REGEX, 'Please enter a valid email address (e.g. partner@acmefreight.com).'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const ForgotPasswordForm: React.FC = () => {
  const navigate = useNavigate();
  const [honeypot, setHoneypot] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [successMessage, setSuccessMessage] = useState(
    'If an account is associated with this email, password reset instructions have been sent.'
  );

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
    },
  });

  const forgotMutation = useMutation({
    mutationFn: (email: string) =>
      requestForgotPasswordApi({
        email,
        clientTimestamp: new Date().toISOString(),
      }),
    onSuccess: (data) => {
      setSuccessMessage(
        data.message ||
          'If an account is associated with this email, password reset instructions have been sent.'
      );
      setIsSuccess(true);
    },
    onError: (error: unknown) => {
      const authErr = error as AuthApiError;
      setError('root', {
        message:
          authErr?.message ||
          'Unable to submit password reset request. Please try again shortly.',
      });
      if (authErr?.fieldErrors?.email) {
        setError('email', { message: authErr.fieldErrors.email });
      }
    },
  });

  const onSubmit = (data: ForgotPasswordFormValues) => {
    clearErrors('root');

    // Bot honeypot check: if filled, pretend success immediately without API dispatch
    if (honeypot) {
      console.warn('[Bot Trap] Honeypot triggered. Suppressing reset request.');
      setSubmittedEmail(data.email);
      setIsSuccess(true);
      return;
    }

    setSubmittedEmail(data.email);
    forgotMutation.mutate(data.email);
  };

  return (
    <div className="activation-card-container">
      <div className="activation-card forgot-password-card">
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">Instructions Dispatched</h2>
            <p className="success-desc">
              {submittedEmail ? (
                <>
                  If an account is associated with <strong>{submittedEmail}</strong>, password reset instructions have been sent.
                </>
              ) : (
                successMessage
              )}
            </p>

            <div className="reset-notice-box">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <Clock size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  For security, the password reset link is strictly limited to a <strong>15-minute TTL</strong>.
                  Any previous pending reset requests have been superseded.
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
                <span>{errors.root.message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="activation-form" noValidate>
              {/* Invisible Bot-Trap Honeypot Field */}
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
                <label htmlFor="website-trap-field">Website</label>
                <input
                  id="website-trap-field"
                  type="text"
                  name="website"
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
              icon={<ShieldAlert size={15} />}
              className="partner-security-notice"
            >
              Zero-enumeration security: To protect business accounts, confirmation is provided regardless of account existence.
            </InfoNotice>
          </>
        )}
      </div>
    </div>
  );
};
