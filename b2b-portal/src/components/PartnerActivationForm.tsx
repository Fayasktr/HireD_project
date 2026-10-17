import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { InputField, Button, InfoNotice } from './ui';
import { HeaderLogo } from './HeaderLogo';

// Zod Schema with strict RFC-compliant email & password constraints
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Please enter a valid email address (e.g. partner@example.com).'),
  password: z
    .string()
    .min(1, 'Password is required.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const PartnerActivationForm: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    try {
      // Simulated login authentication
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setSubmittedEmail(data.email);
      setIsSuccess(true);
    } catch {
      setError('root', { message: 'Authentication failed. Please verify your credentials.' });
    }
  };

  return (
    <div className="activation-card-container">
      <div className="activation-card">
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">Login Successful!</h2>
            <p className="success-desc">
              Welcome back! Redirecting you to the HireD operations dashboard for{' '}
              <strong>{submittedEmail}</strong>.
            </p>
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => {
                setIsSuccess(false);
                reset();
              }}
            >
              Go to Dashboard
            </Button>
          </div>
        ) : (
          <>
            <header className="card-header">
              <div className="mobile-brand-logo">
                <HeaderLogo />
              </div>
              <h2 className="card-title">
                <span className="mobile-only-text">Welcome back</span>
                <span className="desktop-only-text">Welcome, HireD Partner</span>
              </h2>
              <p className="card-subtitle">
                <span className="mobile-only-text">Sign in to your HireD Partner account</span>
                <span className="desktop-only-text">Enter your credentials to access your B2B partner portal operations.</span>
              </p>
            </header>

            {errors.root?.message && (
              <div className="form-alert-error" role="alert">
                <AlertCircle size={16} className="alert-icon" />
                <span>{errors.root.message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="activation-form" noValidate>
              {/* Field 1: Email ID */}
              <InputField
                id="partner-email"
                label="Email ID"
                type="email"
                placeholder="partner@example.com"
                prefixIcon={<Mail size={18} />}
                autoComplete="email"
                error={errors.email?.message}
                {...register('email')}
              />

              {/* Field 2: Password with inline Forgot Password in label row */}
              <InputField
                id="partner-password"
                label="Password"
                rightLabel={
                  <a
                    href="#forgot-password"
                    className="forgot-password-link"
                    onClick={(e) => {
                      e.preventDefault();
                      alert('Password reset instructions have been sent to your email.');
                    }}
                  >
                    Forgot password?
                  </a>
                }
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                prefixIcon={<Lock size={18} />}
                autoComplete="current-password"
                error={errors.password?.message}
                suffixAction={
                  <button
                    type="button"
                    className="btn-toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
                {...register('password')}
              />

              {/* Action Button: Sign In / Log In */}
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                rightIcon={<ArrowRight size={16} />}
              >
                Sign In
              </Button>
            </form>

            <div className="card-divider-wrap">
              <div className="card-divider-or" role="separator">
                <span className="card-divider-line" />
                <span className="card-divider-text">OR</span>
                <span className="card-divider-line" />
              </div>
            </div>

            {/* Info Notice */}
            <InfoNotice
              icon={<ShieldCheck size={15} />}
              className="partner-security-notice"
            >
              Secure B2B Portal access. Authorized partner personnel only.
            </InfoNotice>

            {/* Footer Legal */}
            <footer className="card-footer">
              <p className="legal-disclaimer">
                By signing in, you agree to HireD's{' '}
                <a href="#terms" className="legal-link">Terms of Service</a> &{' '}
                <a href="#privacy" className="legal-link">Privacy Policy</a>.
              </p>
            </footer>
          </>
        )}
      </div>
    </div>
  );
};

// Also export as PartnerLoginForm for cleaner semantics
export const PartnerLoginForm = PartnerActivationForm;
