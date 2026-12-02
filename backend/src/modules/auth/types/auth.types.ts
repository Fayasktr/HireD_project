/**
 * ==============================================================================
 * Auth Domain Models, Interfaces & Custom Domain Errors
 * Part of the Model [M] in Modular MVC Architecture
 * Strict Clean / SOLID separation: Zero database and zero HTTP framework coupling
 * ==============================================================================
 */

import { isStaffRole as checkStaffRole } from '../../../shared/constants/staff-roles.js';

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  OPERATIONS_EXECUTIVE = 'OPERATIONS_EXECUTIVE',
  HR = 'HR',
  ACCOUNTS = 'ACCOUNTS',
  LEAD_HEAD = 'LEAD_HEAD',
  COMPANY_ADMIN = 'COMPANY_ADMIN',
  DRIVER = 'DRIVER',
}

/**
 * User account lifecycle states
 */
export enum UserStatus {
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DEACTIVATED = 'DEACTIVATED',
}

/**
 * Properties required to construct a User domain entity
 */
export interface UserProps {
  id: string;
  email: string;
  phone?: string | null;
  fullName?: string | null;
  name?: string | null;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  regionIds?: string[];
  canViewPrices?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class UserEntity {
  public readonly id: string;
  public readonly email: string;
  public readonly phone: string | null;
  public readonly fullName: string | null;
  public readonly name: string | null;
  public readonly passwordHash: string;
  public readonly role: UserRole;
  public readonly status: UserStatus;
  public readonly regionIds: string[];
  public readonly canViewPrices: boolean;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email.toLowerCase().trim();
    this.phone = props.phone ? props.phone.trim() : null;
    this.fullName = props.fullName ? props.fullName.trim() : (props.name ? props.name.trim() : null);
    this.name = this.fullName;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
    this.status = props.status;
    this.regionIds = props.regionIds ?? [];
    this.canViewPrices = Boolean(props.canViewPrices);
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isActive(): boolean {
    return this.status === UserStatus.ACTIVE;
  }

  public isSuspended(): boolean {
    return this.status === UserStatus.SUSPENDED;
  }

  public isStaffRole(): boolean {
    return checkStaffRole(this.role);
  }

  public isAdminRole(): boolean {
    return this.isStaffRole();
  }

  public hasRole(role: UserRole): boolean {
    return this.role === role;
  }

  public toJSON(): Omit<UserProps, 'passwordHash'> {
    return {
      id: this.id,
      name: this.name,
      fullName: this.fullName,
      email: this.email,
      phone: this.phone,
      role: this.role,
      status: this.status,
      regionIds: this.regionIds,
      canViewPrices: this.canViewPrices,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

/**
 * Properties required to construct a Refresh Token session entity
 */
export interface RefreshTokenProps {
  id: string;
  userId: string;
  tokenHash: string;
  isRevoked: boolean;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Refresh Token session entity encapsulating session validity rules
 */
export class RefreshTokenEntity {
  public readonly id: string;
  public readonly userId: string;
  public readonly tokenHash: string;
  public readonly isRevoked: boolean;
  public readonly expiresAt: Date;
  public readonly ipAddress: string | null;
  public readonly userAgent: string | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: RefreshTokenProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.tokenHash = props.tokenHash;
    this.isRevoked = props.isRevoked;
    this.expiresAt = props.expiresAt;
    this.ipAddress = props.ipAddress ?? null;
    this.userAgent = props.userAgent ?? null;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  public isValid(): boolean {
    return !this.isRevoked && !this.isExpired();
  }
}

/**
 * Data Transfer Objects (DTOs) for Admin Authentication
 */
export interface AdminLoginInput {
  email: string;
  password: string;
  _hp_company_url?: string;
}

export interface AdminAuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    isSuperAdmin: boolean;
    regionIds: string[];
    canViewPrices: boolean;
    leadHeadApprovals?: string[];
    canCreateBackdatedTrips?: boolean;
  };
}

export interface JwtTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  isSuperAdmin: boolean;
  regionIds?: string[];
  canViewPrices?: boolean;
  companyId?: string;
}

export interface CreateUserDto {
  email: string;
  phone?: string | null;
  passwordHash: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface TokenPairDto {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
  user?: AdminAuthResult['user'];
}

export interface AuthUserDto {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

// ------------------------------------------------------------------------------
// Custom Domain Errors (Clean Error Architecture)
// ------------------------------------------------------------------------------

export class DomainError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(message: string, code: string, statusCode = 400) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor(message = 'Invalid email or password.') {
    super(message, 'INVALID_CREDENTIALS', 401);
  }
}

export class AccountLockedError extends DomainError {
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds = 900,
    message = 'Account locked due to excessive failed attempts. Please retry after 15 minutes.'
  ) {
    super(message, 'ACCOUNT_TEMPORARILY_LOCKED', 429);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AccountSuspendedError extends DomainError {
  constructor(message = 'Account suspended. Please contact operations.') {
    super(message, 'ACCOUNT_SUSPENDED', 403);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Unauthorized access.') {
    super(message, 'UNAUTHORIZED', 401);
  }
}
