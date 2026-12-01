/**
 * ==============================================================================
 * Company Auth Repository
 * File: company-auth.repository.ts
 * Prisma-backed encapsulation for Company, Passkey, Token, and Audit logs
 * Implements ICompanyAuthRepository
 * ==============================================================================
 */

import {
  Prisma,
  PrismaClient,
  Company as PrismaCompany,
  CompanyPasskey as PrismaPasskey,
  CompanyPasswordResetToken as PrismaCompanyPasswordResetToken,
  CompanyLoginMethod,
} from '@prisma/client';
import {
  BadRequestError,
  AccountSuspendedError,
  ConflictError,
  EmailAlreadyExistsError,
  NotFoundError,
} from '../../../shared/errors/app.error.js';
import {
  AtomicPasswordResetInput,
  CompanyEntity,
  CompanyPasskeyEntity,
  CompanyPasswordResetTokenEntity,
  CreateCompanyLoginLogRepoInput,
  CreateCompanyPasskeyRepoInput,
  ICompanyAccountRepository,
  ICompanyAuthRepository,
  ICompanyLoginAuditRepository,
  ICompanyPasskeyRepository,
  ICompanyPasswordResetRepository,
  ICompanyRefreshTokenRepository,
  UpdateCompanyProfileInput,
} from '../types/company-auth.types.js';

/** Company row + linked user credentials (email/phone/password live on users). */
type CompanyWithUser = PrismaCompany & {
  user: {
    email: string;
    phone: string | null;
    passwordHash: string;
  };
  regions?: Array<{
    region: {
      id: string;
      name: string;
      code: string;
    };
  }>;
};

const companyWithUserInclude = {
  user: {
    select: {
      email: true,
      phone: true,
      passwordHash: true,
    },
  },
  regions: {
    where: { region: { isActive: true } },
    orderBy: { region: { name: 'asc' as const } },
    select: {
      region: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    },
  },
} as const;

export class PrismaCompanyAuthRepository
  implements
    ICompanyAuthRepository,
    ICompanyAccountRepository,
    ICompanyPasskeyRepository,
    ICompanyRefreshTokenRepository,
    ICompanyLoginAuditRepository,
    ICompanyPasswordResetRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  private toCompanyDomain(raw: CompanyWithUser): CompanyEntity {
    return new CompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.user.email,
      contactPhone: raw.user.phone ?? '',
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.user.passwordHash,
      driverSplitPercent: Number(raw.driverSplitPercent),
      companySplitPercent: Number(raw.companySplitPercent),
      isActive: raw.isActive,
      isSuspended: raw.isSuspended,
      mustChangePassword: raw.mustChangePassword,
      currentChallenge: raw.currentChallenge,
      challengeExpiresAt: raw.challengeExpiresAt,
      regions: raw.regions?.map((entry) => entry.region) ?? [],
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

  private toResetTokenDomain(
    raw: PrismaCompanyPasswordResetToken
  ): CompanyPasswordResetTokenEntity {
    return new CompanyPasswordResetTokenEntity({
      id: raw.id,
      companyId: raw.companyId,
      tokenHash: raw.tokenHash,
      isUsed: raw.isUsed,
      expiresAt: raw.expiresAt,
      ipAddress: raw.ipAddress,
      userAgent: raw.userAgent,
      createdAt: raw.createdAt,
      usedAt: raw.usedAt,
    });
  }

  public async findCompanyByEmail(email: string): Promise<CompanyEntity | null> {
    const record = await this.prisma.company.findFirst({
      where: { user: { email: email.toLowerCase().trim() } },
      include: companyWithUserInclude,
    });
    return record ? this.toCompanyDomain(record) : null;
  }

  public async findCompanyById(id: string): Promise<CompanyEntity | null> {
    const record = await this.prisma.company.findUnique({
      where: { id },
      include: companyWithUserInclude,
    });
    return record ? this.toCompanyDomain(record) : null;
  }

  public async updateContactProfile(
    companyId: string,
    input: UpdateCompanyProfileInput
  ): Promise<CompanyEntity> {
    const normalizedEmail = input.contactEmail.toLowerCase().trim();
    const trimmedPerson = input.contactPerson.trim();
    const trimmedPhone = input.contactPhone.trim();

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.company.findUnique({
          where: { id: companyId },
          select: { userId: true },
        });
        if (!existing) {
          throw new NotFoundError('Company', companyId);
        }

        const emailOwner = await tx.user.findFirst({
          where: { email: normalizedEmail, NOT: { id: existing.userId } },
          select: { id: true },
        });
        if (emailOwner) {
          throw new EmailAlreadyExistsError('A company with this email address already exists.');
        }

        const phoneOwner = await tx.user.findFirst({
          where: { phone: trimmedPhone, NOT: { id: existing.userId } },
          select: { id: true },
        });
        if (phoneOwner) {
          throw new ConflictError('A company with this phone number already exists.');
        }

        return tx.company.update({
          where: { id: companyId },
          data: {
            contactPerson: trimmedPerson,
            user: {
              update: {
                fullName: trimmedPerson,
                email: normalizedEmail,
                phone: trimmedPhone,
              },
            },
          },
          include: companyWithUserInclude,
        });
      });

      return this.toCompanyDomain(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = String(error.meta?.target);
        if (target.includes('email')) {
          throw new EmailAlreadyExistsError('A company with this email address already exists.');
        }
        if (target.includes('phone')) {
          throw new ConflictError('A company with this phone number already exists.');
        }
      }
      throw error;
    }
  }

  public async changePassword(companyId: string, oldHash: string, newHash: string): Promise<boolean> {
    return this.prisma.$transaction(async tx => {
      const company = await tx.company.findFirst({ where: { id: companyId, isActive: true, isSuspended: false }, select: { userId: true } });
      if (!company) return false;
      const changed = await tx.user.updateMany({ where: { id: company.userId, passwordHash: oldHash }, data: { passwordHash: newHash } });
      if (changed.count !== 1) return false;
      await tx.companyRefreshToken.updateMany({ where: { companyId, isRevoked: false }, data: { isRevoked: true } });
      await tx.companyPasswordResetToken.updateMany({ where: { companyId, isUsed: false }, data: { isUsed: true } });
      return true;
    });
  }

  public async updatePasswordAndActivate(
    companyId: string,
    newPasswordHash: string
  ): Promise<CompanyEntity> {
    const record = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { userId: true, isSuspended: true },
      });
      if (!company) {
        throw new BadRequestError('Company not found');
      }
      if (company.isSuspended) {
        throw new AccountSuspendedError('Account suspended. Please contact operations.');
      }

      await tx.user.update({
        where: { id: company.userId },
        data: { passwordHash: newPasswordHash },
      });

      return tx.company.update({
        where: { id: companyId },
        data: {
          mustChangePassword: false,
          isActive: true,
        },
        include: companyWithUserInclude,
      });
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

  public async createPasswordResetToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<CompanyPasswordResetTokenEntity> {
    const record = await this.prisma.companyPasswordResetToken.create({
      data: {
        companyId,
        tokenHash,
        expiresAt,
        ipAddress: ip ?? null,
        userAgent: ua ?? null,
        isUsed: false,
      },
    });
    return this.toResetTokenDomain(record);
  }

  public async findResetTokenByHash(
    tokenHash: string
  ): Promise<CompanyPasswordResetTokenEntity | null> {
    const record = await this.prisma.companyPasswordResetToken.findUnique({
      where: { tokenHash },
    });
    return record ? this.toResetTokenDomain(record) : null;
  }

  public async invalidatePendingResetTokens(companyId: string): Promise<void> {
    await this.prisma.companyPasswordResetToken.updateMany({
      where: {
        companyId,
        isUsed: false,
      },
      data: {
        isUsed: true,
      },
    });
  }

  /**
   * Unit-of-work: consume reset token, apply password/activation flags from the
   * service, revoke sessions, and write the audit log — atomically.
   */
  public async executeAtomicPasswordReset(
    input: AtomicPasswordResetInput
  ): Promise<CompanyEntity> {
    return this.prisma.$transaction(async (tx) => {
      const tokenRecord = await tx.companyPasswordResetToken.findUnique({
        where: { tokenHash: input.tokenHash },
      });

      if (!tokenRecord || tokenRecord.isUsed || tokenRecord.expiresAt < new Date()) {
        throw new BadRequestError('Invalid or expired password reset link');
      }

      const now = new Date();

      await tx.companyPasswordResetToken.update({
        where: { id: tokenRecord.id },
        data: {
          isUsed: true,
          usedAt: now,
        },
      });

      await tx.companyPasswordResetToken.updateMany({
        where: {
          companyId: tokenRecord.companyId,
          isUsed: false,
        },
        data: {
          isUsed: true,
        },
      });

      const company = await tx.company.findUnique({
        where: { id: tokenRecord.companyId },
        select: { userId: true },
      });
      if (!company) {
        throw new BadRequestError('Invalid or expired password reset link');
      }

      await tx.user.update({
        where: { id: company.userId },
        data: { passwordHash: input.newPasswordHash },
      });

      const updatedCompany = await tx.company.update({
        where: { id: tokenRecord.companyId },
        data: {
          mustChangePassword: input.mustChangePassword,
          isActive: input.isActive,
        },
        include: companyWithUserInclude,
      });

      await tx.companyRefreshToken.updateMany({
        where: {
          companyId: tokenRecord.companyId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
        },
      });

      await tx.companyLoginLog.create({
        data: {
          companyId: tokenRecord.companyId,
          loginMethod: CompanyLoginMethod.PASSWORD_RESET,
          ipAddress: input.ip ?? null,
          userAgent: input.ua ?? null,
        },
      });

      return this.toCompanyDomain(updatedCompany);
    });
  }
}

