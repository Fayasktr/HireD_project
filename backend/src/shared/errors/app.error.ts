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

  constructor(entityName: string, field: string, value: string) {
    super(`${entityName} with ${field} '${value}' already exists`);
  }
}

export class BadRequestError extends AppError {
  public readonly statusCode = 400;
  public readonly errorCode = 'BAD_REQUEST';

  constructor(message: string, details?: unknown) {
    super(message, details);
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
