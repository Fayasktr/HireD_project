import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  Loader2,
} from 'lucide-react';
import { InputField, Button } from './ui';
import { useAuthStore } from '../store/useAuthStore';
import { loginCompanyApi, AuthApiError } from '../services/authService';
import { resolveCompanyName } from '../utils/companyName';
import { getSafeRedirectUrl } from '../utils/redirectUrl';

// Strict RFC-compliant email regex: requires valid local-part, @, domain, and top-level domain (.com, .org, etc.)
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

// Zod Schema with strict RFC-compliant email & password constraints
const loginSchema = z.object({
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
  const location = useLocation();
  const setAuthUser = useAuthStore((state) => state.login);
  const setSetupSession = useAuthStore((state) => state.setSetupSession);
  const sessionExpired = useAuthStore((state) => state.sessionExpired);
  const setSessionExpired = useAuthStore((state) => state.setSessionExpired);
  const accountSuspendedMessage = useAuthStore((state) => state.accountSuspendedMessage);
  const setAccountSuspended = useAuthStore((state) => state.setAccountSuspended);

  const [showPassword, setShowPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [successMessage, setSuccessMessage] = useState('Login Successful!');
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  const [showFallbackCta, setShowFallbackCta] = useState(false);

  const searchParams = new URLSearchParams(location.search);
  const fromQuery = searchParams.get('from');
  const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from;
  const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined;
  const targetUrl = getSafeRedirectUrl(fromQuery || statePath);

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
      setSessionExpired(false);
      const responseData = data.data;
      const accessToken = data.accessToken || responseData?.accessToken;

      // Authoritative companyName directly from login API response
      const rawCompanyName =
        responseData?.companyName ??
        responseData?.company?.companyName ??
        data.user?.companyName;
      const companyName = resolveCompanyName(rawCompanyName);

      const email =
        responseData?.contactEmail ||
        data.user?.email ||
        responseData?.user?.email ||
        responseData?.company?.contactEmail ||
        variables.email;

      const companyId = responseData?.id || responseData?.company?.id || '';

      const userName =
        data.user?.name ||
        responseData?.user?.name ||
        companyName;

      const role = data.user?.role || responseData?.user?.role || 'Operations Lead';
      const responseMsg = data.message || 'Login Successful!';

      const requiresPasswordChange = Boolean(
        responseData?.mustChangePassword ??
        responseData?.requiresPasswordChange ??
        responseData?.must_change_password
      );

      const setupToken =
        responseData?.setupToken ||
        responseData?.token ||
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
          company: {
            id: companyId,
            companyName,
            contactEmail: email,
            isActive: true,
          },
        });
        setIsSuccess(true);
      } else {
        setAuthUser(
          {
            id: companyId,
            email,
            name: userName,
            companyName,
            role,
            isActive: true,
          },
          accessToken,
          {
            id: companyId,
            companyName,
            contactEmail: email,
            isActive: true,
          }
        );
        setIsSuccess(true);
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
    if (sessionExpired) setSessionExpired(false);
    if (accountSuspendedMessage) setAccountSuspended(false);
    console.log('[Company Login] Submitting credentials to login endpoint for:', data.email);

    loginMutation.mutate(data);
  };

  // Automated redirect timer with fallback CTA display if navigation stalls
  useEffect(() => {
    if (!isSuccess) {
      setShowFallbackCta(false);
      return;
    }

    // 1. Smooth auto-navigation
    const redirectTimer = setTimeout(() => {
      if (isFirstTimeSetup) {
        navigate('/setup-password');
      } else {
        navigate(targetUrl, { replace: true });
      }
    }, 1200);

    // 2. Fallback timer: only show the manual button after delay if not redirected
    const fallbackTimer = setTimeout(() => {
      setShowFallbackCta(true);
    }, 3000);

    return () => {
      clearTimeout(redirectTimer);
      clearTimeout(fallbackTimer);
    };
  }, [isSuccess, isFirstTimeSetup, navigate, targetUrl]);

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

            {/* Visual spinner shown while automatic redirection is taking place */}
            {!showFallbackCta ? (
              <div
                className="flex items-center justify-center gap-2 mt-4 text-xs font-semibold text-slate-500"
                style={{ minHeight: '40px' }}
              >
                <Loader2 size={16} className="animate-spin text-[#6F2794]" />
                <span>Redirecting...</span>
              </div>
            ) : (
              /* Fallback CTA: only shown after timeout if automatic redirect has not occurred */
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
                    navigate(targetUrl, { replace: true });
                  }
                }}
              >
                {isFirstTimeSetup ? 'Proceed to Password Setup' : 'Go to Dashboard'}
              </Button>
            )}
          </div>
        ) : (
          <>
            <header className="card-header">
              <h2 className="card-title">
                Welcome, <img src="/logo.svg" alt="HireD" className="card-title-logo" /> Partner
              </h2>
              <p className="card-subtitle">
                Enter your credentials to access your HireD partner portal operations.
              </p>
            </header>

            {accountSuspendedMessage && !errors.root?.message && (
              <div className="form-alert-warning" role="alert" data-testid="account-suspended-alert">
                <AlertCircle size={16} className="alert-icon" />
                <span>{accountSuspendedMessage}</span>
              </div>
            )}

            {sessionExpired && !accountSuspendedMessage && !errors.root?.message && (
              <div className="form-alert-warning" role="alert" data-testid="session-expired-alert">
                <AlertCircle size={16} className="alert-icon" />
                <span>Your session expired. Please sign in again.</span>
              </div>
            )}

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
                {...register('email', {
                  onChange: () => {
                    if (sessionExpired) setSessionExpired(false);
                    if (accountSuspendedMessage) setAccountSuspended(false);
                  },
                })}
              />

              {/* Field 2: Password with inline Forgot Password in label row */}
              <InputField
                id="partner-password"
                label="Password"
                rightLabel={
                  <button
                    type="button"
                    className="forgot-password-link"
                    onClick={() => navigate('/forgot-password')}
                  >
                    Forgot password?
                  </button>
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
                {...register('password', {
                  onChange: () => {
                    if (sessionExpired) setSessionExpired(false);
                    if (accountSuspendedMessage) setAccountSuspended(false);
                  },
                })}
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
