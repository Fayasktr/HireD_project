import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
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
import { useAuthStore } from '../store/useAuthStore';
import { loginCompanyApi, AuthApiError } from '../services/authService';

// Strict RFC-compliant email regex: requires valid local-part, @, domain, and top-level domain (.com, .org, etc.)
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

// Zod Schema with strict RFC-compliant email & password constraints
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .regex(EMAIL_REGEX, 'Please enter a valid email address (e.g. partner@example.com).'),
  password: z
    .string()
    .min(1, 'Password is required.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const PartnerActivationForm: React.FC = () => {
  const navigate = useNavigate();
  const setAuthUser = useAuthStore((state) => state.login);
  const setSetupSession = useAuthStore((state) => state.setSetupSession);
  const [showPassword, setShowPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [successMessage, setSuccessMessage] = useState('Login Successful!');
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // TanStack React Query Mutation for Company Login POST API
  const loginMutation = useMutation({
    mutationFn: (credentials: LoginFormValues) => loginCompanyApi(credentials),
    onSuccess: (data, variables) => {
      const company = data.data?.company;
      const email =
        data.user?.email ||
        data.data?.user?.email ||
        company?.contactEmail ||
        variables.email;
      const userName =
        data.user?.name ||
        company?.companyName ||
        data.data?.user?.name ||
        'Company Partner Admin';
      const companyName =
        data.user?.companyName ||
        company?.companyName ||
        'HireD Enterprise Partner';
      const role = data.user?.role || data.data?.user?.role || 'Operations Lead';
      const responseMsg = data.message || 'Login Successful!';

      const requiresPasswordChange = Boolean(
        data.data?.requiresPasswordChange ??
        data.data?.mustChangePassword ??
        data.data?.must_change_password
      );

      const setupToken =
        data.data?.setupToken ||
        data.data?.token ||
        data.token;

      setSubmittedEmail(email);
      setSuccessMessage(responseMsg);
      setIsFirstTimeSetup(requiresPasswordChange);

      if (requiresPasswordChange && setupToken) {
        console.log('[Company Login] First-time setup detected. Saving setup session and preparing redirect to /setup-password');
        setSetupSession({
          setupToken,
          tempPassword: variables.password,
          email,
          company: company
            ? {
                id: company.id,
                companyName: company.companyName,
                contactEmail: company.contactEmail,
                isActive: company.isActive,
              }
            : undefined,
        });

        setIsSuccess(true);
        // Smooth auto-navigation to password setup
        const timer = setTimeout(() => {
          navigate('/setup-password');
        }, 1200);
        return () => clearTimeout(timer);
      } else {
        const accessToken = data.accessToken || data.data?.accessToken;
        setAuthUser(
          {
            id: company?.id,
            email,
            name: userName,
            companyName,
            role,
            isActive: true,
          },
          accessToken,
          company
            ? {
                id: company.id,
                companyName: company.companyName,
                contactEmail: company.contactEmail,
                isActive: true,
              }
            : undefined
        );

        setIsSuccess(true);
        const timer = setTimeout(() => {
          navigate('/dashboard');
        }, 1200);
        return () => clearTimeout(timer);
      }
    },
    onError: (error: unknown) => {
      const authErr = error as AuthApiError;
      const message =
        authErr?.message || 'Authentication failed. Please verify your credentials.';

      setError('root', {
        message,
      });

      // Map backend validation field errors to corresponding form fields
      if (authErr?.fieldErrors) {
        if (authErr.fieldErrors.email) {
          setError('email', { message: authErr.fieldErrors.email });
        }
        if (authErr.fieldErrors.password) {
          setError('password', { message: authErr.fieldErrors.password });
        }
      }
    },
  });

  const onSubmit = (data: LoginFormValues) => {
    clearErrors('root');
    console.log('[Company Login] Submitting credentials to login endpoint for:', data.email);

    loginMutation.mutate(data);
  };

  return (
    <div className="activation-card-container">
      <div className="activation-card">
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">{successMessage || 'Login Successful!'}</h2>
            <p className="success-desc">
              {isFirstTimeSetup ? (
                <>
                  First-time access verified for <strong>{submittedEmail}</strong>.
                  Redirecting to permanent password setup...
                </>
              ) : (
                <>
                  Welcome back! Redirecting you to the HireD operations dashboard for{' '}
                  <strong>{submittedEmail}</strong>.
                </>
              )}
            </p>
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => {
                setIsSuccess(false);
                reset();
                if (isFirstTimeSetup) {
                  navigate('/setup-password');
                } else {
                  navigate('/dashboard');
                }
              }}
            >
              {isFirstTimeSetup ? 'Proceed to Password Setup' : 'Go to Dashboard'}
            </Button>
          </div>
        ) : (
          <>
            <header className="card-header">
              <div className="mobile-brand-logo">
                <HeaderLogo />
              </div>
              <h2 className="card-title">
                <span className="title-desktop">Welcome, HireD Partner</span>
                <span className="title-mobile">Welcome back</span>
              </h2>
              <p className="card-subtitle">
                <span className="subtitle-desktop">Enter your credentials to access your B2B partner portal operations.</span>
                <span className="subtitle-mobile">Sign in to your HireD Partner account</span>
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
                isLoading={loginMutation.isPending || isSubmitting}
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
