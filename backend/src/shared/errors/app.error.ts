// ==============================================================================
// Application Error Hierarchy
// Standardized domain and application exception classes
// ==============================================================================

export abstract class AppError extends Error {
  public abstract readonly statusCode: number;
  public readonly timestamp: string;

  constructor(message: string, public readonly details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.timestamp = new Date().toISOString();
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  constructor(entityName: string, identifier: string | number) {
    super(`${entityName} with identifier '${identifier}' was not found`);
  }
}

export class DuplicateError extends AppError {
  public readonly statusCode = 409;
  constructor(entityName: string, field: string, value: string) {
    super(`${entityName} with ${field} '${value}' already exists`);
  }
}

export class BadRequestError extends AppError {
  public readonly statusCode = 400;
  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}

export class UnauthorizedError extends AppError {
  public readonly statusCode = 401;
  constructor(message = 'Authentication credentials are required or invalid') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  public readonly statusCode = 403;
  constructor(message = 'You do not have sufficient privileges to access this resource') {
    super(message);
  }
}

export class ConflictError extends AppError {
  public readonly statusCode = 409;
  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}

export class ValidationError extends AppError {
  public readonly statusCode = 422;
  constructor(message: string, details?: unknown) {
    super(message, details);
  }
}
