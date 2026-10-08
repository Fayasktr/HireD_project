// ==============================================================================
// Auth Domain Models, Entities & Data Transfer Objects (M in MVCS)
// Pure domain objects with 0 database dependencies
// ==============================================================================

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  DISPATCHER = 'DISPATCHER',
  FINANCE_ADMIN = 'FINANCE_ADMIN',
  COMPANY_ADMIN = 'COMPANY_ADMIN',
  DRIVER = 'DRIVER',
}

export enum UserStatus {
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DEACTIVATED = 'DEACTIVATED',
}

export interface UserProps {
  id: string;
  email: string;
  phone?: string | null;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class UserEntity {
  public readonly id: string;
  public readonly email: string;
  public readonly phone: string | null;
  public readonly passwordHash: string;
  public readonly role: UserRole;
  public readonly status: UserStatus;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email.toLowerCase().trim();
    this.phone = props.phone ? props.phone.trim() : null;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isActive(): boolean {
    return this.status === UserStatus.ACTIVE;
  }

  public isSuspended(): boolean {
    return this.status === UserStatus.SUSPENDED;
  }

  public hasRole(role: UserRole): boolean {
    return this.role === role;
  }

  public toJSON(): Omit<UserProps, 'passwordHash'> {
    return {
      id: this.id,
      email: this.email,
      phone: this.phone,
      role: this.role,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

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
}

export interface AuthUserDto {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}
