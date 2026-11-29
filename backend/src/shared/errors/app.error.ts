// ==============================================================================
// Application Error Hierarchy
// Standardized domain and application exception classes
// Implements Section 8.1 of architecture.md
// ==============================================================================

export abstract class AppError extends Error {
  public abstract readonly statusCode: number;
  public abstract readonly errorCode: string;
  public readonly isOperational: boolean = true;
  public readonly timestamp: string;

  constructor(message: string, public readonly details: unknown = null) {
    super(message);
    this.name = this.constructor.name;
    this.timestamp = new Date().toISOString();
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Invalid credntials.',
  FORBIDDEN: 'You do not have permission to do that.',
  NOT_FOUND: "We couldn't find what you were looking for.",
  VALIDATION_ERROR: 'Please check the information and try again.',
  GENERIC_BAD_REQUEST: 'Please check the information and try again.',
  CONFLICT: 'That information is already in use. Please review it and try again.',
  VEHICLE_ALREADY_REQUESTED: 'This vehicle already has a driver request at that time. Choose another vehicle or time.',
  VEHICLE_UNAVAILABLE_TODAY: 'The selected vehicle is currently in use today. Please select another vehicle or schedule for a future date.',
  VEHICLE_NOT_FOUND: 'The selected company vehicle was not found or has been removed.',
  PASSWORD_REUSED: 'Please choose a password you have not used before.',
  ACCOUNT_SUSPENDED: 'Your account is currently unavailable. Please contact support.',
  ACCOUNT_TEMPORARILY_LOCKED: 'Too many attempts were made. Please try again later.',
  INTERNAL_SERVER_ERROR: 'Something went wrong on our side. Please try again shortly.',
  CANNOT_MODIFY_ASSIGNED_TRIP_REQUEST: 'Cannot modify a trip request that has already been assigned to a driver.',
  CANNOT_CANCEL_ASSIGNED_TRIP_REQUEST: 'Cannot cancel a trip request that has already been assigned to a driver.',
  CANNOT_MODIFY_ACCEPTED_TRIP_REQUEST: 'Cannot modify a trip request that has already been accepted.',
  CANNOT_CANCEL_ACCEPTED_TRIP_REQUEST: 'Cannot cancel a trip request that has already been accepted.',
  TRIP_REQUEST_ALREADY_CANCELLED: 'Trip request has already been cancelled.',
} as const;

/**
 * Returns text that is safe and useful to show in a client application.
 * Error codes and details remain available to clients that need to handle a
 * specific failure without exposing implementation terms in the message.
 */
export function getUserFriendlyErrorMessage(error: AppError): string {
  switch (error.errorCode) {
    case 'UNAUTHORIZED':
    case 'INVALID_CREDENTIALS':
      return ERROR_MESSAGES.UNAUTHORIZED;
    case 'FORBIDDEN':
      return ERROR_MESSAGES.FORBIDDEN;
    case 'NOT_FOUND':
      return error.message && !error.message.endsWith('was not found') && error.message !== 'Not Found'
        ? error.message
        : ERROR_MESSAGES.NOT_FOUND;
    case 'VEHICLE_NOT_FOUND':
      return error.message || ERROR_MESSAGES.VEHICLE_NOT_FOUND;
    case 'VEHICLE_UNAVAILABLE':
      return error.message || ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY;
    case 'VALIDATION_ERROR':
      return error.message && error.message !== 'Validation error' && error.message !== 'VALIDATION_ERROR'
        ? error.message
        : ERROR_MESSAGES.VALIDATION_ERROR;
    case 'BAD_REQUEST':
      return error.message && error.message !== 'Bad Request' && error.message !== 'BAD_REQUEST'
        ? error.message
        : ERROR_MESSAGES.GENERIC_BAD_REQUEST;
    case 'DUPLICATE_ENTITY':
    case 'CONFLICT':
      return error.message && error.message !== 'Conflict' && error.message !== 'CONFLICT'
        ? error.message
        : ERROR_MESSAGES.CONFLICT;
    case 'VEHICLE_ALREADY_REQUESTED':
      return ERROR_MESSAGES.VEHICLE_ALREADY_REQUESTED;
    case 'PASSWORD_REUSED':
      return ERROR_MESSAGES.PASSWORD_REUSED;
    case 'ACCOUNT_SUSPENDED':
      return ERROR_MESSAGES.ACCOUNT_SUSPENDED;
    case 'ACCOUNT_TEMPORARILY_LOCKED':
      return ERROR_MESSAGES.ACCOUNT_TEMPORARILY_LOCKED;
    default:
      return error.message || 'We could not complete your request. Please try again.';
  }
}

export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly errorCode = 'NOT_FOUND';

  constructor(entityName: string, identifier?: string | number) {
    super(identifier !== undefined ? `${entityName} with identifier '${identifier}' was not found` : entityName);
  }
}

export class DuplicateError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'DUPLICATE_ENTITY';

  constructor(entityName: string, field: string, value: string, message?: string) {
    super(message ?? `${entityName} with ${field} '${value}' already exists`);
  }
}

export class VehicleAlreadyRequestedError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'VEHICLE_ALREADY_REQUESTED';

  constructor() {
    super('A driver request already exists for this vehicle and scheduled time.');
  }
}

export class VehicleUnavailableTodayError extends AppError {
  public readonly statusCode = 400;
  public readonly errorCode = 'VEHICLE_UNAVAILABLE';

  constructor(message: string = ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY) {
    super(message);
  }
}

export class VehicleNotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly errorCode = 'VEHICLE_NOT_FOUND';

  constructor(message: string = ERROR_MESSAGES.VEHICLE_NOT_FOUND) {
    super(message);
  }
}

export class OrderCodeConflictError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'ORDER_CODE_CONFLICT';

  constructor() {
    super('A generated order code already exists.');
  }
}

export class BadRequestError extends AppError {
  public readonly statusCode = 400;
  public readonly errorCode = 'BAD_REQUEST';

  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}

export class PasswordReusedError extends AppError {
  public readonly statusCode = 400;
  public readonly errorCode = 'PASSWORD_REUSED';

  constructor() {
    super('New password cannot be the same as the previous password.');
  }
}

export class UnauthorizedError extends AppError {
  public readonly statusCode = 401;
  public readonly errorCode = 'UNAUTHORIZED';

  constructor(message = 'Authentication credentials are required or invalid') {
    super(message);
  }
}

export class InvalidCredentialsError extends AppError {
  public readonly statusCode = 401;
  public readonly errorCode = 'INVALID_CREDENTIALS';

  constructor(message = 'Invalid email or password.') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  public readonly statusCode = 403;
  public readonly errorCode = 'FORBIDDEN';

  constructor(message = 'You do not have sufficient privileges to access this resource') {
    super(message);
  }
}

export class AccountSuspendedError extends AppError {
  public readonly statusCode = 403;
  public readonly errorCode = 'ACCOUNT_SUSPENDED';

  constructor(message = 'Account suspended. Please contact operations.') {
    super(message);
  }
}

export class ConflictError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'CONFLICT';

  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}

export class EmailAlreadyExistsError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'EMAIL_ALREADY_EXISTS';

  constructor(message = 'A company with this email address already exists.') {
    super(message);
  }
}

export class ValidationError extends AppError {
  public readonly statusCode = 422;
  public readonly errorCode = 'VALIDATION_ERROR';

  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}

export class AccountLockedError extends AppError {
  public readonly statusCode = 429;
  public readonly errorCode = 'ACCOUNT_TEMPORARILY_LOCKED';
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds = 900,
    message = 'Account locked due to excessive failed attempts. Please retry after 15 minutes.'
  ) {
    super(message);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
