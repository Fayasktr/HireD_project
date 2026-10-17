/**
 * ==============================================================================
 * Company Auth Repository
 * File: company-auth.repository.ts
 * Prisma-backed encapsulation for Company, Passkey, Token, and Audit logs
 * Implements ICompanyAuthRepository
 * ==============================================================================
 */

import {
  PrismaClient,
  Company as PrismaCompany,
  CompanyPasskey as PrismaPasskey,
} from '@prisma/client';
import {
  CompanyEntity,
  CompanyPasskeyEntity,
  CreateCompanyLoginLogRepoInput,
  CreateCompanyPasskeyRepoInput,
  ICompanyAuthRepository,
} from '../types/company-auth.types.js';

export class PrismaCompanyAuthRepository implements ICompanyAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private toCompanyDomain(raw: PrismaCompany): CompanyEntity {
    return new CompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.contactEmail,
      contactPhone: raw.contactPhone,
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.passwordHash,
      driverSplitPercent: Number(raw.driverSplitPercent),
      companySplitPercent: Number(raw.companySplitPercent),
      isActive: raw.isActive,
      mustChangePassword: raw.mustChangePassword,
      currentChallenge: raw.currentChallenge,
      challengeExpiresAt: raw.challengeExpiresAt,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  private toPasskeyDomain(raw: PrismaPasskey): CompanyPasskeyEntity {
    return new CompanyPasskeyEntity({
      id: raw.id,
      companyId: raw.companyId,
      credentialId: raw.credentialId,
      publicKey: new Uint8Array(raw.publicKey),
      counter: raw.counter,
      deviceName: raw.deviceName,
      deviceType: raw.deviceType,
      backedUp: raw.backedUp,
      transports: raw.transports,
      createdAt: raw.createdAt,
      lastUsedAt: raw.lastUsedAt,
    });
  }

  public async findCompanyByEmail(email: string): Promise<CompanyEntity | null> {
    const record = await this.prisma.company.findUnique({
      where: { contactEmail: email.toLowerCase().trim() },
    });
    return record ? this.toCompanyDomain(record) : null;
  }

  public async findCompanyById(id: string): Promise<CompanyEntity | null> {
    const record = await this.prisma.company.findUnique({
      where: { id },
    });
    return record ? this.toCompanyDomain(record) : null;
  }

  public async updatePasswordAndActivate(
    companyId: string,
    newPasswordHash: string
  ): Promise<CompanyEntity> {
    const record = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
        isActive: true,
      },
    });
    return this.toCompanyDomain(record);
  }

  public async updateChallenge(
    companyId: string,
    challenge: string | null,
    expiresAt: Date | null
  ): Promise<void> {
    await this.prisma.company.update({
      where: { id: companyId },
      data: {
        currentChallenge: challenge,
        challengeExpiresAt: expiresAt,
      },
    });
  }

  public async findPasskeysByCompanyId(companyId: string): Promise<CompanyPasskeyEntity[]> {
    const records = await this.prisma.companyPasskey.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r) => this.toPasskeyDomain(r));
  }

  public async findPasskeyByCredentialId(credentialId: string): Promise<CompanyPasskeyEntity | null> {
    const record = await this.prisma.companyPasskey.findUnique({
      where: { credentialId },
    });
    return record ? this.toPasskeyDomain(record) : null;
  }

  public async createPasskey(input: CreateCompanyPasskeyRepoInput): Promise<CompanyPasskeyEntity> {
    const record = await this.prisma.companyPasskey.create({
      data: {
        companyId: input.companyId,
        credentialId: input.credentialId,
        publicKey: Buffer.from(input.publicKey),
        counter: input.counter,
        deviceName: input.deviceName,
        deviceType: input.deviceType,
        backedUp: input.backedUp,
        transports: input.transports,
      },
    });
    return this.toPasskeyDomain(record);
  }

  public async updatePasskeyCounter(passkeyId: string, counter: bigint): Promise<void> {
    await this.prisma.companyPasskey.update({
      where: { id: passkeyId },
      data: {
        counter,
        lastUsedAt: new Date(),
      },
    });
  }

  public async deletePasskey(passkeyId: string, companyId: string): Promise<boolean> {
    const result = await this.prisma.companyPasskey.deleteMany({
      where: {
        id: passkeyId,
        companyId,
      },
    });
    return result.count > 0;
  }

  public async saveRefreshToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<void> {
    await this.prisma.companyRefreshToken.create({
      data: {
        companyId,
        tokenHash,
        expiresAt,
        ipAddress: ip ?? null,
        userAgent: ua ?? null,
        isRevoked: false,
      },
    });
  }

  public async findRefreshToken(
    tokenHash: string
  ): Promise<{ companyId: string; isRevoked: boolean; expiresAt: Date } | null> {
    return this.prisma.companyRefreshToken.findUnique({
      where: { tokenHash },
      select: { companyId: true, isRevoked: true, expiresAt: true },
    });
  }

  public async revokeRefreshToken(tokenHash: string): Promise<void> {
    await this.prisma.companyRefreshToken.updateMany({
      where: { tokenHash },
      data: { isRevoked: true },
    });
  }

  public async revokeAllCompanyRefreshTokens(companyId: string): Promise<void> {
    await this.prisma.companyRefreshToken.updateMany({
      where: { companyId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  public async createLoginLog(log: CreateCompanyLoginLogRepoInput): Promise<void> {
    await this.prisma.companyLoginLog.create({
      data: {
        companyId: log.companyId,
        loginMethod: log.loginMethod,
        ipAddress: log.ipAddress ?? null,
        userAgent: log.userAgent ?? null,
        clientTimestamp: log.clientTimestamp ?? null,
        passkeyId: log.passkeyId ?? null,
      },
    });
  }

  public async getLastLogin(companyId: string): Promise<Date | null> {
    const last = await this.prisma.companyLoginLog.findFirst({
      where: { companyId },
      orderBy: { serverTimestamp: 'desc' },
      select: { serverTimestamp: true },
    });
    return last ? last.serverTimestamp : null;
  }
}
