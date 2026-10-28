import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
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
  Building2,
} from 'lucide-react';
import { InputField, Button, InfoNotice } from './ui';
import { HeaderLogo } from './HeaderLogo';
import { useAuthStore } from '../store/useAuthStore';
import {
  setupPasswordApi,
  AuthApiError,
  type SetupPasswordPayload,
} from '../services/authService';
import { tokenStorage } from '../services/tokenStorage';
import { resolveCompanyName } from '../utils/companyName';

// Password Validation Rules according to HireD Auth Spec:
// - Minimum 10 characters
// - At least 1 uppercase letter (A-Z)
// - At least 1 lowercase letter (a-z)
// - At least 1 number (0-9)
// - At least 1 special character (!@#$%^&*...)
// - Must be different from the current temporary password
// - Confirm password matches new password

const setupPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current temporary password is required.'),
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
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from current temporary password.',
    path: ['newPassword'],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match. Please verify your confirmation.',
    path: ['confirmPassword'],
  });

export type SetupPasswordFormValues = z.infer<typeof setupPasswordSchema>;

export const SetupPasswordForm: React.FC = () => {
  const navigate = useNavigate();

  const setupToken = useAuthStore((state) => state.setupToken);
  const tempPassword = useAuthStore((state) => state.tempPassword);
  const company = useAuthStore((state) => state.company);
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);
  const clearSetupSession = useAuthStore((state) => state.clearSetupSession);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('Password setup successful!');

  const {
    register,
    handleSubmit,
    control,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<SetupPasswordFormValues>({
    resolver: zodResolver(setupPasswordSchema),
    mode: 'onChange',
    defaultValues: {
      currentPassword: tempPassword || '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const currentPasswordVal = useWatch({ control, name: 'currentPassword' }) || '';
  const newPasswordVal = useWatch({ control, name: 'newPassword' }) || '';
  const confirmPasswordVal = useWatch({ control, name: 'confirmPassword' }) || '';

  // Real-time requirement criteria
  const reqLength = newPasswordVal.length >= 10;
  const reqUpper = /[A-Z]/.test(newPasswordVal);
  const reqLower = /[a-z]/.test(newPasswordVal);
  const reqNumber = /[0-9]/.test(newPasswordVal);
  const reqSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPasswordVal);
  const reqDifferent =
    Boolean(newPasswordVal && currentPasswordVal) &&
    newPasswordVal !== currentPasswordVal;

  const passedCriteriaCount = [
    reqLength,
    reqUpper,
    reqLower,
    reqNumber,
    reqSpecial,
    reqDifferent,
  ].filter(Boolean).length;

  // React Query mutation to activate account and set permanent password
  const setupMutation = useMutation({
    mutationFn: (values: SetupPasswordPayload) => {
      const activeToken = setupToken || tokenStorage.getSetupToken() || '';
      return setupPasswordApi(values, activeToken);
    },
    onSuccess: (response) => {
      console.log('[Setup Password] Success response:', response);
      const resMsg =
        response.message ||
        'Password setup successful. Company account is now fully active.';
      setSuccessMessage(resMsg);

      const responseData = response.data;
      const accessToken = responseData?.accessToken;
      const resCompany = responseData?.company;

      const rawCompanyName: string | null | undefined =
        typeof responseData?.companyName === 'string'
          ? responseData.companyName
          : typeof resCompany?.companyName === 'string'
          ? resCompany.companyName
          : company?.companyName ?? user?.companyName;
      const resolvedCompanyName = resolveCompanyName(rawCompanyName);

      const companyId: string =
        (typeof responseData?.id === 'string' && responseData.id) ||
        (typeof resCompany?.id === 'string' && resCompany.id) ||
        company?.id ||
        '';
      const email: string =
        (typeof resCompany?.contactEmail === 'string' && resCompany.contactEmail) ||
        (typeof responseData?.contactEmail === 'string' && responseData.contactEmail) ||
        user?.email ||
        '';

      // Update auth store with permanent credentials
      login(
        {
          id: companyId,
          email,
          name: resolvedCompanyName,
          companyName: resolvedCompanyName,
          role: 'Operations Lead',
          isActive: true,
        },
        accessToken,
        {
          id: companyId,
          companyName: resolvedCompanyName,
          contactEmail: email,
          isActive: true,
        }
      );

      clearSetupSession();
      setIsSuccess(true);

      // Auto-navigate to dashboard after 1.5s
      const timer = setTimeout(() => {
        navigate('/dashboard');
      }, 1500);
      return () => clearTimeout(timer);
    },
    onError: (error: unknown) => {
      const authErr = error as AuthApiError;
      const message =
        authErr?.message ||
        'Unable to set permanent password. Please check your credentials and try again.';

      setError('root', { message });

      if (authErr?.fieldErrors) {
        if (authErr.fieldErrors.currentPassword) {
          setError('currentPassword', { message: authErr.fieldErrors.currentPassword });
        }
        if (authErr.fieldErrors.newPassword) {
          setError('newPassword', { message: authErr.fieldErrors.newPassword });
        }
        if (authErr.fieldErrors.confirmPassword) {
          setError('confirmPassword', { message: authErr.fieldErrors.confirmPassword });
        }
      }
    },
  });

  const onSubmit = (data: SetupPasswordFormValues) => {
    clearErrors('root');
    setupMutation.mutate({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
      confirmPassword: data.confirmPassword,
    });
  };

  // If user arrives without setup token, offer fallback
  if (!setupToken && !tokenStorage.getSetupToken()) {
    return (
      <div className="activation-card-container">
        <div className="activation-card">
          <header className="card-header">
            <div className="mobile-brand-logo">
              <HeaderLogo />
            </div>
            <h2 className="card-title">Setup Session Expired</h2>
            <p className="card-subtitle">
              A temporary setup token is required to initialize your permanent password.
              Please sign in with your temporary credentials first.
            </p>
          </header>

          <div className="form-alert-error" role="alert">
            <AlertCircle size={16} className="alert-icon" />
            <span>Setup session not found or 15-minute token expired.</span>
          </div>

          <div style={{ marginTop: '20px' }}>
            <Button
              type="button"
              variant="primary"
              leftIcon={<ArrowLeft size={16} />}
              onClick={() => navigate('/login')}
            >
              Back to Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="activation-card-container">
      <div className="activation-card setup-password-card">
        {isSuccess ? (
          <div className="activation-success-state" role="status" aria-live="polite">
            <div className="success-icon-wrapper">
              <CheckCircle2 className="success-icon" size={48} />
            </div>
            <h2 className="success-title">{successMessage}</h2>
            <p className="success-desc">
              Your company account has been fully activated with enterprise security credentials.
              Redirecting to your HireD Operations Dashboard...
            </p>
            <Button
              type="button"
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => {
                navigate('/dashboard');
              }}
            >
              Open B2B Dashboard
            </Button>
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
                  Step 2 of 2: Security Initialization
                </span>
              </div>
              <h2 className="card-title">Set Permanent Password</h2>
              <p className="card-subtitle">
                Create a strong, permanent corporate password to activate your HireD company operations portal.
              </p>

              {(company?.companyName || user?.email) && (
                <div className="company-context-pill">
                  <Building2 size={13} className="text-indigo-600 mr-1.5" />
                  <span className="font-medium text-slate-700">
                    {company?.companyName || 'Enterprise Partner'}
                  </span>
                  {user?.email && (
                    <span className="text-slate-400 text-xs ml-1">({user.email})</span>
                  )}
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
              {/* Field 1: Current Temporary Password */}
              <InputField
                id="setup-current-password"
                label="Temporary Password"
                type={showCurrentPassword ? 'text' : 'password'}
                placeholder="Enter temporary password received"
                prefixIcon={<Lock size={18} />}
                autoComplete="current-password"
                error={errors.currentPassword?.message}
                suffixAction={
                  <button
                    type="button"
                    className="btn-toggle-password"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                  >
                    {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
                {...register('currentPassword')}
              />

              {/* Field 2: New Permanent Password */}
              <InputField
                id="setup-new-password"
                label="New Permanent Password"
                type={showNewPassword ? 'text' : 'password'}
                placeholder="Enter permanent password"
                prefixIcon={<KeyRound size={18} />}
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

              {/* Password Requirement Checklist & Strength */}
              <div className="password-checklist-box">
                <div className="checklist-header">
                  <span className="checklist-title">Security Requirements:</span>
                  <span className="checklist-count text-xs font-semibold">
                    {passedCriteriaCount}/6 satisfied
                  </span>
                </div>

                {/* Progress bar */}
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
                    {reqLength ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>10+ characters</span>
                  </div>
                  <div className={`check-item ${reqUpper ? 'check-pass' : ''}`}>
                    {reqUpper ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>Uppercase (A-Z)</span>
                  </div>
                  <div className={`check-item ${reqLower ? 'check-pass' : ''}`}>
                    {reqLower ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>Lowercase (a-z)</span>
                  </div>
                  <div className={`check-item ${reqNumber ? 'check-pass' : ''}`}>
                    {reqNumber ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>Number (0-9)</span>
                  </div>
                  <div className={`check-item ${reqSpecial ? 'check-pass' : ''}`}>
                    {reqSpecial ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>Special symbol (!@#$)</span>
                  </div>
                  <div className={`check-item ${reqDifferent ? 'check-pass' : ''}`}>
                    {reqDifferent ? <Check size={12} className="check-icon-pass" /> : <X size={12} className="check-icon-fail" />}
                    <span>Different from temp password</span>
                  </div>
                </div>
              </div>

              {/* Field 3: Confirm Permanent Password */}
              <InputField
                id="setup-confirm-password"
                label="Confirm Permanent Password"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Re-enter permanent password"
                prefixIcon={<Lock size={18} />}
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                helperText={
                  confirmPasswordVal && newPasswordVal === confirmPasswordVal
                    ? 'Passwords match'
                    : undefined
                }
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

              {/* Submit Button */}
              <Button
                type="submit"
                variant="primary"
                isLoading={setupMutation.isPending || isSubmitting}
                rightIcon={<ShieldCheck size={16} />}
              >
                Set Password & Activate
              </Button>
            </form>

            {/* Back link */}
            <div className="card-back-row">
              <button
                type="button"
                className="btn-link-subtle"
                onClick={() => {
                  clearSetupSession();
                  navigate('/login');
                }}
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
              Temporary setup token expires in 15 minutes. Once activated, all subsequent logins use your permanent credentials.
            </InfoNotice>
          </>
        )}
      </div>
    </div>
  );
};
