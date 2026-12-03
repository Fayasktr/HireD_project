export const COMPANY_TOKEN_ROLES = {
  ADMIN: 'COMPANY_ADMIN',
  SETUP: 'COMPANY_SETUP',
} as const;

export const COMPANY_AUTH_MESSAGES = {
  PASSWORD_CHANGED: 'Password changed successfully. Please log in again.',
  FIRST_TIME_LOGIN_SUCCESS: 'First-time login successful. Initial password setup required.',
  LOGIN_SUCCESS: 'Company login successful.',
  PERMANENT_PASSWORD_ESTABLISHED: 'Permanent password established. Account activated successfully.',
  TOKEN_REFRESHED: 'Token pair refreshed successfully.',
  LOGGED_OUT: 'Logged out successfully.',
  PROFILE_RETRIEVED: 'Company profile retrieved successfully.',
  PROFILE_UPDATED: 'Company profile updated successfully.',
  PASSKEY_REG_OPTIONS_GENERATED: 'Passkey registration options generated.',
  PASSKEY_REGISTERED: 'Passkey registered successfully.',
  PASSKEY_AUTH_OPTIONS_GENERATED: 'Passkey authentication options generated.',
  PASSKEY_LOGIN_SUCCESS: 'Passkey login successful.',
  PASSKEYS_RETRIEVED: 'Registered passkeys retrieved successfully.',
  PASSKEY_REVOKED: 'Passkey revoked successfully.',
  RESET_TOKEN_VERIFIED: 'Reset token verified successfully.',
} as const;

export const COMPANY_AUTH_ERRORS = {
  AUTHENTICATION_REQUIRED: 'Authentication is required.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  ACCOUNT_INACTIVE: 'Your company account is inactive. Please contact operations.',
  ACCOUNT_SUSPENDED: 'Your company account is suspended. Please contact operations.',
  INITIAL_SETUP_REQUIRED: 'Initial password setup is required before using this action.',
  PASSWORD_ALREADY_CONFIGURED: 'Permanent password is already configured.',
  CURRENT_PASSWORD_INCORRECT: 'Current password is incorrect.',
  REFRESH_TOKEN_REQUIRED: 'Refresh token is required.',
  INVALID_REFRESH_TOKEN: 'Refresh token is invalid or expired.',
  COMPANY_NOT_FOUND: 'Company account not found.',
  PASSKEY_NOT_FOUND: 'Passkey not found.',
  PASSKEY_CHALLENGE_EXPIRED: 'Passkey challenge has expired. Please try again.',
  PASSKEY_VERIFICATION_FAILED: 'Passkey verification failed.',
  RESET_TOKEN_INVALID: 'Password reset link is invalid or has expired.',
} as const;
