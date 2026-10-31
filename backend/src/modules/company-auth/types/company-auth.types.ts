/**
 * ==============================================================================
 * Company Auth Types & Interfaces
 * File: company-auth.types.ts (Full Dot Notation per agent.md)
 * Strict Modular MVCS & Dependency Inversion Principle
 * ==============================================================================
 */

import { Request, Response, NextFunction, Router } from 'express';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server';

// ==============================================================================
// Domain Enum: Company Login Method (Decoupled from ORM)
// ==============================================================================

export enum CompanyLoginMethod {
  PASSWORD = 'PASSWORD',
  PASSKEY = 'PASSKEY',
  TEMPORARY_SETUP = 'TEMPORARY_SETUP',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

// ==============================================================================
// Domain Entity: Company
// ==============================================================================

export interface CompanyEntityProps {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes: string | null;
  passwordHash: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  mustChangePassword: boolean;
  currentChallenge: string | null;
  challengeExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class CompanyEntity {
  constructor(private readonly props: CompanyEntityProps) {}

  public get id(): string { return this.props.id; }
  public get companyName(): string { return this.props.companyName; }
  public get contactPerson(): string { return this.props.contactPerson; }
  public get contactEmail(): string { return this.props.contactEmail; }
  public get contactPhone(): string { return this.props.contactPhone; }
  public get address(): string { return this.props.address; }
  public get notes(): string | null { return this.props.notes; }
  public get passwordHash(): string { return this.props.passwordHash; }
  public get driverSplitPercent(): number { return this.props.driverSplitPercent; }
  public get companySplitPercent(): number { return this.props.companySplitPercent; }
  public get isActive(): boolean { return this.props.isActive; }
  public get mustChangePassword(): boolean { return this.props.mustChangePassword; }
  public get currentChallenge(): string | null { return this.props.currentChallenge; }
  public get challengeExpiresAt(): Date | null { return this.props.challengeExpiresAt; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get updatedAt(): Date { return this.props.updatedAt; }

  public toJSON(): CompanyPublicDto {
    return {
      id: this.props.id,
      companyName: this.props.companyName,
      contactPerson: this.props.contactPerson,
      contactEmail: this.props.contactEmail,
      contactPhone: this.props.contactPhone,
      address: this.props.address,
      notes: this.props.notes,
      driverSplitPercent: this.props.driverSplitPercent,
      companySplitPercent: this.props.companySplitPercent,
      isActive: this.props.isActive,
      mustChangePassword: this.props.mustChangePassword,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

// ==============================================================================
// Domain Entity: Passkey
// ==============================================================================

export interface CompanyPasskeyEntityProps {
  id: string;
  companyId: string;
  credentialId: string;
  publicKey: Uint8Array;
  counter: bigint;
  deviceName: string;
  deviceType: string;
  backedUp: boolean;
  transports: string[];
  createdAt: Date;
  lastUsedAt: Date | null;
}

export class CompanyPasskeyEntity {
  constructor(private readonly props: CompanyPasskeyEntityProps) {}

  public get id(): string { return this.props.id; }
  public get companyId(): string { return this.props.companyId; }
  public get credentialId(): string { return this.props.credentialId; }
  public get publicKey(): Uint8Array { return this.props.publicKey; }
  public get counter(): bigint { return this.props.counter; }
  public get deviceName(): string { return this.props.deviceName; }
  public get deviceType(): string { return this.props.deviceType; }
  public get backedUp(): boolean { return this.props.backedUp; }
  public get transports(): string[] { return this.props.transports; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get lastUsedAt(): Date | null { return this.props.lastUsedAt; }

  public toDTO(): PasskeyDto {
    return {
      id: this.props.id,
      deviceName: this.props.deviceName,
      deviceType: this.props.deviceType,
      backedUp: this.props.backedUp,
      transports: this.props.transports,
      createdAt: this.props.createdAt.toISOString(),
      lastUsedAt: this.props.lastUsedAt ? this.props.lastUsedAt.toISOString() : null,
    };
  }
}

// ==============================================================================
// Domain Entity: Password Reset Token
// ==============================================================================

export interface CompanyPasswordResetTokenEntityProps {
  id: string;
  companyId: string;
  tokenHash: string;
  isUsed: boolean;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  usedAt: Date | null;
}

export class CompanyPasswordResetTokenEntity {
  constructor(private readonly props: CompanyPasswordResetTokenEntityProps) {}

  public get id(): string { return this.props.id; }
  public get companyId(): string { return this.props.companyId; }
  public get tokenHash(): string { return this.props.tokenHash; }
  public get isUsed(): boolean { return this.props.isUsed; }
  public get expiresAt(): Date { return this.props.expiresAt; }
  public get ipAddress(): string | null { return this.props.ipAddress; }
  public get userAgent(): string | null { return this.props.userAgent; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get usedAt(): Date | null { return this.props.usedAt; }

  public isValid(): boolean {
    return !this.props.isUsed && this.props.expiresAt > new Date();
  }
}

// ==============================================================================
// DTOs
// ==============================================================================

export interface CompanyPublicDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes: string | null;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  mustChangePassword: boolean;
  hasPasskeys?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PasskeyDto {
  id: string;
  deviceName: string;
  deviceType: string;
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface CompanyLoginInput {
  email?: string;
  username?: string;
  password: string;
  clientTimestamp?: string | number;
  rememberMe?: boolean;
  remember_me?: boolean;
  [key: string]: any;
}

export interface CompanySetupPasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  clientTimestamp?: string | number;
  [key: string]: any;
}

export interface CompanyAuthResult {
  requiresPasswordChange: false;
  mustChangePassword?: false;
  must_change_password?: false;
  accessToken: string;
  token?: string;
  refreshToken: string;
  expiresIn: number;
  company: CompanyPublicDto & { is_active?: boolean; must_change_password?: boolean };
}

export interface CompanyFirstTimeResult {
  requiresPasswordChange: true;
  mustChangePassword?: true;
  must_change_password?: true;
  setupToken: string;
  token?: string;
  accessToken?: string;
  company: {
    id: string;
    companyName: string;
    contactEmail: string;
    isActive?: boolean;
    is_active?: boolean;
    mustChangePassword?: boolean;
    must_change_password?: boolean;
  };
}

export type CompanyLoginResult = CompanyAuthResult | CompanyFirstTimeResult;


export interface CompanyProfileDto {
  company: CompanyPublicDto;
  totalPasskeys: number;
  lastLogin: string | null;
}

export interface CreateCompanyPasskeyRepoInput {
  companyId: string;
  credentialId: string;
  publicKey: Uint8Array;
  counter: bigint;
  deviceName: string;
  deviceType: string;
  backedUp: boolean;
  transports: string[];
}

export interface CreateCompanyLoginLogRepoInput {
  companyId: string;
  loginMethod: CompanyLoginMethod;
  ipAddress?: string;
  userAgent?: string;
  clientTimestamp?: Date;
  passkeyId?: string;
}

export interface ForgotPasswordInput {
  email: string;
  clientTimestamp?: string;
}

export interface VerifyResetTokenInput {
  token: string;
}

export interface VerifyResetTokenResult {
  valid: boolean;
  message?: string;
  maskedEmail?: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
  confirmPassword: string;
  clientTimestamp?: string;
}

// ==============================================================================
// Narrow Repository Ports (ISP) — PrismaCompanyAuthRepository implements all
// ==============================================================================

export interface ICompanyAccountRepository {
  changePassword(companyId: string, oldHash: string, newHash: string): Promise<boolean>;
  findCompanyByEmail(email: string): Promise<CompanyEntity | null>;
  findCompanyById(id: string): Promise<CompanyEntity | null>;
  updatePasswordAndActivate(companyId: string, newPasswordHash: string): Promise<CompanyEntity>;
  updateChallenge(companyId: string, challenge: string | null, expiresAt: Date | null): Promise<void>;
}

export interface ICompanyPasskeyRepository {
  findPasskeysByCompanyId(companyId: string): Promise<CompanyPasskeyEntity[]>;
  findPasskeyByCredentialId(credentialId: string): Promise<CompanyPasskeyEntity | null>;
  createPasskey(input: CreateCompanyPasskeyRepoInput): Promise<CompanyPasskeyEntity>;
  updatePasskeyCounter(passkeyId: string, counter: bigint): Promise<void>;
  deletePasskey(passkeyId: string, companyId: string): Promise<boolean>;
}

export interface ICompanyRefreshTokenRepository {
  saveRefreshToken(companyId: string, tokenHash: string, expiresAt: Date, ip?: string, ua?: string): Promise<void>;
  findRefreshToken(tokenHash: string): Promise<{ companyId: string; isRevoked: boolean; expiresAt: Date } | null>;
  revokeRefreshToken(tokenHash: string): Promise<void>;
  revokeAllCompanyRefreshTokens(companyId: string): Promise<void>;
}

export interface ICompanyLoginAuditRepository {
  createLoginLog(log: CreateCompanyLoginLogRepoInput): Promise<void>;
  getLastLogin(companyId: string): Promise<Date | null>;
}

/** Clear unit-of-work inputs; account activation policy is decided by the service. */
export interface AtomicPasswordResetInput {
  tokenHash: string;
  newPasswordHash: string;
  mustChangePassword: boolean;
  isActive: boolean;
  ip?: string;
  ua?: string;
}

export interface ICompanyPasswordResetRepository {
  createPasswordResetToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<CompanyPasswordResetTokenEntity>;
  findResetTokenByHash(tokenHash: string): Promise<CompanyPasswordResetTokenEntity | null>;
  invalidatePendingResetTokens(companyId: string): Promise<void>;
  executeAtomicPasswordReset(input: AtomicPasswordResetInput): Promise<CompanyEntity>;
}

/** Composite for modules that still need the full surface. */
export interface ICompanyAuthRepository
  extends ICompanyAccountRepository,
    ICompanyPasskeyRepository,
    ICompanyRefreshTokenRepository,
    ICompanyLoginAuditRepository,
    ICompanyPasswordResetRepository {}

// ==============================================================================
// Service Interfaces
// ==============================================================================

export interface IssuedCompanyToken {
  token: string;
  expiresAt: Date;
}

export interface CompanyAccessTokenPayload {
  companyId: string;
  companyName: string;
  role: string;
}

export interface CompanySetupTokenPayload {
  companyId: string;
  email: string;
}

export interface ICompanyTokenService {
  issueAccessToken(companyId: string, companyName: string): Promise<string>;
  issueSetupToken(companyId: string, email: string): Promise<string>;
  issueRefreshToken(companyId: string): Promise<IssuedCompanyToken>;
  verifyAccessToken(token: string): Promise<CompanyAccessTokenPayload>;
  verifySetupToken(token: string): Promise<CompanySetupTokenPayload>;
  verifyRefreshToken(token: string): Promise<string>;
  hashRefreshToken(token: string): string;
}

export interface ICompanyPasswordResetService {
  requestPasswordReset(input: ForgotPasswordInput, ip?: string, ua?: string): Promise<{ message: string }>;
  verifyResetToken(rawToken: string): Promise<VerifyResetTokenResult>;
  resetPassword(input: ResetPasswordInput, ip?: string, ua?: string): Promise<{ message: string }>;
}

export interface ICompanyAuthService {
  changePassword(companyId: string, input: { currentPassword: string; newPassword: string; confirmPassword: string }): Promise<void>;
  loginWithPassword(input: CompanyLoginInput, ip?: string, ua?: string): Promise<CompanyLoginResult>;
  setupInitialPassword(companyId: string, input: CompanySetupPasswordInput, ip?: string, ua?: string): Promise<CompanyAuthResult & { suggestPasskeyRegistration: true }>;
  refreshToken(oldRefreshToken: string, ip?: string, ua?: string): Promise<{ accessToken: string; newRefreshToken: string }>;
  logout(refreshToken?: string): Promise<void>;
  getProfile(companyId: string): Promise<CompanyProfileDto>;
  requestPasswordReset(input: ForgotPasswordInput, ip?: string, ua?: string): Promise<{ message: string }>;
  verifyResetToken(rawToken: string): Promise<VerifyResetTokenResult>;
  resetPassword(input: ResetPasswordInput, ip?: string, ua?: string): Promise<{ message: string }>;
}

export interface ICompanyPasskeyService {
  generateRegistrationOptions(companyId: string): Promise<PublicKeyCredentialCreationOptionsJSON>;
  verifyRegistration(companyId: string, response: RegistrationResponseJSON, deviceName: string): Promise<PasskeyDto>;
  generateLoginOptions(email: string): Promise<PublicKeyCredentialRequestOptionsJSON>;
  verifyLogin(email: string, response: AuthenticationResponseJSON, clientTimestamp?: string, ip?: string, ua?: string): Promise<CompanyAuthResult>;
  listPasskeys(companyId: string): Promise<PasskeyDto[]>;
  revokePasskey(companyId: string, passkeyId: string): Promise<void>;
}

// ==============================================================================
// Controller Interface
// ==============================================================================

export interface ICompanyAuthController {
  changePassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  login(req: Request, res: Response, next: NextFunction): Promise<void>;
  setupPassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  refresh(req: Request, res: Response, next: NextFunction): Promise<void>;
  logout(req: Request, res: Response, next: NextFunction): Promise<void>;
  getProfile(req: Request, res: Response, next: NextFunction): Promise<void>;
  getPasskeyRegisterOptions(req: Request, res: Response, next: NextFunction): Promise<void>;
  verifyPasskeyRegistration(req: Request, res: Response, next: NextFunction): Promise<void>;
  getPasskeyLoginOptions(req: Request, res: Response, next: NextFunction): Promise<void>;
  verifyPasskeyLogin(req: Request, res: Response, next: NextFunction): Promise<void>;
  listPasskeys(req: Request, res: Response, next: NextFunction): Promise<void>;
  revokePasskey(req: Request, res: Response, next: NextFunction): Promise<void>;
  forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  verifyResetToken(req: Request, res: Response, next: NextFunction): Promise<void>;
  resetPassword(req: Request, res: Response, next: NextFunction): Promise<void>;
}

export interface CompanyAuthModule {
  repository: ICompanyAuthRepository;
  authService: ICompanyAuthService;
  passkeyService: ICompanyPasskeyService;
  controller: ICompanyAuthController;
  router: Router;
}
