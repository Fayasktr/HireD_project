import { Request, Response, NextFunction, Router } from 'express';
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import {
  CompanyEntity,
  CompanyLoginMethod,
  CompanyPasskeyEntity,
  CompanyPasswordResetTokenEntity,
} from './company-auth.entities.types.js';

export * from './company-auth.entities.types.js';

export interface CompanyRegionDto {
  id: string;
  name: string;
  code: string;
}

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
  isSuspended: boolean;
  mustChangePassword: boolean;
  hasPasskeys?: boolean;
  regions?: CompanyRegionDto[];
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

export interface UpdateCompanyProfileInput {
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
}

export interface ICompanyAccountRepository {
  changePassword(companyId: string, oldHash: string, newHash: string): Promise<boolean>;
  findCompanyByEmail(email: string): Promise<CompanyEntity | null>;
  findCompanyById(id: string): Promise<CompanyEntity | null>;
  updateContactProfile(companyId: string, input: UpdateCompanyProfileInput): Promise<CompanyEntity>;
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

export interface ICompanyAuthRepository
  extends ICompanyAccountRepository,
    ICompanyPasskeyRepository,
    ICompanyRefreshTokenRepository,
    ICompanyLoginAuditRepository,
    ICompanyPasswordResetRepository {}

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
  updateProfile(companyId: string, input: UpdateCompanyProfileInput): Promise<CompanyPublicDto>;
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

export interface ICompanyAuthController {
  changePassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  login(req: Request, res: Response, next: NextFunction): Promise<void>;
  setupPassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  refresh(req: Request, res: Response, next: NextFunction): Promise<void>;
  logout(req: Request, res: Response, next: NextFunction): Promise<void>;
  getProfile(req: Request, res: Response, next: NextFunction): Promise<void>;
  updateProfile(req: Request, res: Response, next: NextFunction): Promise<void>;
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
  profileRouter: Router;
}
