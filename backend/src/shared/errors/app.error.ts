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

/**
 * Returns text that is safe and useful to show in a client application.
 * Error codes and details remain available to clients that need to handle a
 * specific failure without exposing implementation terms in the message.
 */
export function getUserFriendlyErrorMessage(error: AppError): string {
  switch (error.errorCode) {
    case 'UNAUTHORIZED':
    case 'INVALID_CREDENTIALS':
      return 'Please sign in to continue.';
    case 'FORBIDDEN':
      return 'You do not have permission to do that.';
    case 'NOT_FOUND':
      return "We couldn't find what you were looking for.";
    case 'VALIDATION_ERROR':
    case 'BAD_REQUEST':
      return 'Please check the information and try again.';
    case 'DUPLICATE_ENTITY':
    case 'CONFLICT':
      return 'That information is already in use. Please review it and try again.';
    case 'VEHICLE_ALREADY_REQUESTED':
      return 'This vehicle already has a driver request at that time. Choose another vehicle or time.';
    case 'PASSWORD_REUSED':
      return 'Please choose a password you have not used before.';
    case 'ACCOUNT_SUSPENDED':
      return 'Your account is currently unavailable. Please contact support.';
    case 'ACCOUNT_TEMPORARILY_LOCKED':
      return 'Too many attempts were made. Please try again later.';
    default:
      return 'We could not complete your request. Please try again.';
  }
}

export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly errorCode = 'NOT_FOUND';

  constructor(entityName: string, identifier: string | number) {
    super(`${entityName} with identifier '${identifier}' was not found`);
  }
}

export class DuplicateError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'DUPLICATE_ENTITY';

  constructor(entityName: string, field: string, value: string) {
    super(`${entityName} with ${field} '${value}' already exists`);
  }
}

export class VehicleAlreadyRequestedError extends AppError {
  public readonly statusCode = 409;
  public readonly errorCode = 'VEHICLE_ALREADY_REQUESTED';

  constructor() {
    super('A driver request already exists for this vehicle and scheduled time.');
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
