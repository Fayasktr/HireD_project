/**
 * Base Application API Error Class
 * Conforms to Liskov Substitution Principle (LSP) allowing polymorphic error handling.
 */

export interface ApiValidationErrorDetail {
  field?: string;
  message: string;
}

export class AppApiError extends Error {
  statusCode: number;
  code: string;
  details: ApiValidationErrorDetail[] | null;
  fieldErrors: Record<string, string>;
  rawDetails?: unknown;
  reason?: string;

  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'API_ERROR',
    details: ApiValidationErrorDetail[] | null = null,
    fieldErrors: Record<string, string> = {},
    rawDetails?: unknown,
    reason?: string
  ) {
    super(message);
    this.name = 'AppApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.fieldErrors = fieldErrors;
    this.rawDetails = rawDetails;
    this.reason = reason;

    // Automatically build fieldErrors map if details array was supplied
    if (details && details.length > 0 && Object.keys(fieldErrors).length === 0) {
      this.fieldErrors = details.reduce((acc, curr) => {
        if (curr.field && curr.message) {
          acc[curr.field] = curr.message;
        }
        return acc;
      }, {} as Record<string, string>);
    }
  }
}

/**
 * TripRequestApiError extending AppApiError for backward compatibility
 */
export class TripRequestApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'TRIP_REQUEST_ERROR',
    details: ApiValidationErrorDetail[] | null = null,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, details, fieldErrors);
    this.name = 'TripRequestApiError';
  }
}

/**
 * VehicleApiError extending AppApiError for backward compatibility
 */
export class VehicleApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'VEHICLE_API_ERROR',
    details: ApiValidationErrorDetail[] | null = null,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, details, fieldErrors);
    this.name = 'VehicleApiError';
  }
}

/**
 * AuthApiError extending AppApiError for backward compatibility and polymorphic handling
 */
export class AuthApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'AUTH_ERROR',
    details: ApiValidationErrorDetail[] | null = null,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, details, fieldErrors);
    this.name = 'AuthApiError';
  }
}
