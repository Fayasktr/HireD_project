export const PORTAL_MESSAGES = {
  AUTH: {
    SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
    LOGIN_FAILED: 'Unable to sign in. Please check your credentials and try again.',
    LOGOUT_SUCCESS: 'Signed out successfully.',
  },
  FLEET: {
    ADD_SUCCESS: 'Vehicle added to fleet successfully.',
    UPDATE_SUCCESS: 'Vehicle updated successfully.',
    DELETE_SUCCESS: 'Vehicle removed from fleet.',
    LOAD_ERROR: 'Unable to load company vehicles.',
  },
  BOOKING: {
    SUBMIT_SUCCESS: 'Your driver request has been sent.',
    DRAFT_SAVED: 'Draft saved successfully.',
    CANCEL_SUCCESS: 'Trip request cancelled.',
  },
  COMMON: {
    GENERIC_ERROR: 'Something went wrong. Please try again.',
  },
} as const;
