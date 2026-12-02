import type { CompanyPublicDto, CompanyRegionDto, PasskeyDto } from './company-auth.dto.types.js';

export enum CompanyLoginMethod {
  PASSWORD = 'PASSWORD',
  PASSKEY = 'PASSKEY',
  TEMPORARY_SETUP = 'TEMPORARY_SETUP',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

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
  isSuspended?: boolean;
  mustChangePassword: boolean;
  currentChallenge: string | null;
  challengeExpiresAt: Date | null;
  regions?: CompanyRegionDto[];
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
  public get isSuspended(): boolean { return this.props.isSuspended ?? false; }
  public get mustChangePassword(): boolean { return this.props.mustChangePassword; }
  public get currentChallenge(): string | null { return this.props.currentChallenge; }
  public get challengeExpiresAt(): Date | null { return this.props.challengeExpiresAt; }
  public get regions(): CompanyRegionDto[] | undefined { return this.props.regions; }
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
      isSuspended: this.props.isSuspended ?? false,
      mustChangePassword: this.props.mustChangePassword,
      ...(this.props.regions !== undefined ? { regions: this.props.regions } : {}),
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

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
