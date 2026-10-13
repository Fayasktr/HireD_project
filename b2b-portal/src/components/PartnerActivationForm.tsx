import React, { useState } from 'react';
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

export const PartnerActivationForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Robust RFC 5322 compatible email validation
  const validateEmail = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Email address is required.';
    }
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    if (!emailRegex.test(trimmed)) {
      return 'Please enter a valid email address (e.g. partner@example.com).';
    }
    return null;
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    if (emailTouched) {
      setEmailError(validateEmail(value));
    }
  };

  const handleEmailBlur = () => {
    setEmailTouched(true);
    setEmailError(validateEmail(email));
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setPassword(value);
    if (passwordTouched) {
      setPasswordError(!value ? 'Password is required.' : null);
    }
  };

  const handlePasswordBlur = () => {
    setPasswordTouched(true);
    setPasswordError(!password ? 'Password is required.' : null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const emailValidationErr = validateEmail(email);
    const passwordValidationErr = !password ? 'Please enter your password.' : null;

    setEmailTouched(true);
    setPasswordTouched(true);
    setEmailError(emailValidationErr);
    setPasswordError(passwordValidationErr);

    if (emailValidationErr || passwordValidationErr) {
      return;
    }

    setIsLoading(true);

    // Simulated login authentication
    setTimeout(() => {
      setIsLoading(false);
      setIsSuccess(true);
    }, 1000);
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
              <strong>{email}</strong>.
            </p>
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => {
                setIsSuccess(false);
                setPassword('');
                setEmailTouched(false);
                setPasswordTouched(false);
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
              <h2 className="card-title">Welcome, HireD Partner</h2>
              <p className="card-subtitle">
                Enter your credentials to access your B2B partner portal operations.
              </p>
            </header>

            {errorMessage && (
              <div className="form-alert-error" role="alert">
                <AlertCircle size={16} className="alert-icon" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="activation-form" noValidate>
              {/* Field 1: Email ID */}
              <InputField
                id="partner-email"
                label="Email ID"
                type="email"
                value={email}
                onChange={handleEmailChange}
                onBlur={handleEmailBlur}
                error={emailTouched ? emailError : null}
                placeholder="partner@example.com"
                prefixIcon={<Mail size={18} />}
                autoComplete="email"
                required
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
                value={password}
                onChange={handlePasswordChange}
                onBlur={handlePasswordBlur}
                error={passwordTouched ? passwordError : null}
                placeholder="Enter your password"
                prefixIcon={<Lock size={18} />}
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
                autoComplete="current-password"
                required
              />

              {/* Action Button: Sign In / Log In */}
              <Button
                type="submit"
                variant="primary"
                isLoading={isLoading}
                rightIcon={<ArrowRight size={16} />}
              >
                Sign In
              </Button>
            </form>

            <div className="card-divider" />

            {/* Info Notice */}
            <InfoNotice icon={<ShieldCheck size={15} />}>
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
