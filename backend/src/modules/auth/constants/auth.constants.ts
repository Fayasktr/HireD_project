export const AUTH_MESSAGES = {
  USER_REGISTERED: 'User registered successfully.',
  AUTHENTICATED: 'Authenticated successfully.',
  TOKEN_REFRESHED: 'Token refreshed successfully.',
  SESSION_INVALIDATED: 'Session invalidated successfully.',
  PROFILE_RETRIEVED: 'Profile retrieved successfully.',
  FORGOT_PASSWORD_SENT:
    'If an account is associated with this email, password reset instructions have been sent.',
  PASSWORD_SET: 'Password set successfully. You can now sign in.',
  PASSWORD_CHANGED: 'Password changed successfully. Please log in again.',
} as const;

export const AUTH_ERRORS = {
  INTERNAL_SERVER_ERROR: 'Internal server error',
  REFRESH_TOKEN_COOKIE_REQUIRED: 'Refresh token cookie is required.',
  REFRESH_TOKEN_PAYLOAD_REQUIRED: 'Refresh token cookie or payload is required.',
  UNAUTHORIZED_ACCESS: 'Unauthorized access.',
} as const;
