import { randomUUID } from 'node:crypto';
import {
  ICompaniesRepository,
  CompanyEntity as AdminCompanyEntity,
  CreateCompanyRepoInput,
  FindCompaniesQueryOptions,
  CompanyProps,
} from '../../src/modules/admin-company-management/types/companies.types.js';
import {
  ICompanyAuthRepository,
  CompanyEntity as AuthCompanyEntity,
  CompanyPasskeyEntity,
  CompanyPasswordResetTokenEntity,
  CreateCompanyPasskeyRepoInput,
  CreateCompanyLoginLogRepoInput,
} from '../../src/modules/company-auth/types/company-auth.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

export interface InMemoryCompanyRecord {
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

export class InMemoryCompaniesRepository implements ICompaniesRepository {
  constructor(private readonly store: Map<string, InMemoryCompanyRecord> = new Map()) {}

  private toDomain(raw: InMemoryCompanyRecord): AdminCompanyEntity {
    return new AdminCompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.contactEmail,
      contactPhone: raw.contactPhone,
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.passwordHash,
      driverSplitPercent: raw.driverSplitPercent,
      companySplitPercent: raw.companySplitPercent,
      isActive: raw.isActive,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  public async findDetailsById(id: string) {
    const company = await this.findById(id);
    if (!company) return null;
    const profile = company.toJSON();
    return {
      ...profile,
      billingAddress: profile.address,
      contactName: profile.contactPerson,
      contactNumber: profile.contactPhone,
      payoutSplit: { driverPercent: profile.driverSplitPercent, companyPercent: profile.companySplitPercent },
      totalOrders: 0,
      completedOrders: 0,
      rejectedOrders: 0,
      cancelledOrders: 0,
      totalTripAmount: 0,
      averageTripAmount: null,
      vehicles: [],
    };
  }

  public async findById(id: string): Promise<AdminCompanyEntity | null> {
    const record = this.store.get(id);
    return record ? this.toDomain(record) : null;
  }

  public async findByEmail(email: string): Promise<AdminCompanyEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const record of this.store.values()) {
      if (record.contactEmail.toLowerCase().trim() === normalized) {
        return this.toDomain(record);
      }
    }
    return null;
  }

  public async findByPhone(phone: string): Promise<AdminCompanyEntity | null> {
    const normalized = phone.trim();
    for (const record of this.store.values()) {
      if (record.contactPhone.trim() === normalized) {
        return this.toDomain(record);
      }
    }
    return null;
  }

  public async findByName(companyName: string): Promise<AdminCompanyEntity | null> {
    const normalized = companyName.toLowerCase().trim();
    for (const record of this.store.values()) {
      if (record.companyName.toLowerCase().trim() === normalized) {
        return this.toDomain(record);
      }
    }
    return null;
  }

  public async findAll(): Promise<AdminCompanyEntity[]> {
    return Array.from(this.store.values()).map((r) => this.toDomain(r));
  }

  public async findAndCountAll(
    options: FindCompaniesQueryOptions
  ): Promise<{ items: AdminCompanyEntity[]; total: number }> {
    let list = Array.from(this.store.values());

    if (options.isActive !== undefined) {
      list = list.filter((c) => c.isActive === options.isActive);
    }

    if (options.search && options.search.trim().length > 0) {
      const term = options.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.companyName.toLowerCase().includes(term) ||
          c.contactPerson.toLowerCase().includes(term) ||
          c.contactEmail.toLowerCase().includes(term) ||
          c.contactPhone.toLowerCase().includes(term)
      );
    }

    const total = list.length;
    const items = list.slice(options.skip, options.skip + options.take).map((r) => this.toDomain(r));
    return { items, total };
  }

  public async exists(id: string): Promise<boolean> {
    return this.store.has(id);
  }

  public async existsByEmail(email: string): Promise<boolean> {
    return (await this.findByEmail(email)) !== null;
  }

  public async create(data: CreateCompanyRepoInput): Promise<AdminCompanyEntity> {
    const id = randomUUID();
    const now = new Date();
    const record: InMemoryCompanyRecord = {
      id,
      companyName: data.companyName.trim(),
      contactPerson: data.contactPerson.trim(),
      contactEmail: data.contactEmail.toLowerCase().trim(),
      contactPhone: data.contactPhone.trim(),
      address: data.address.trim(),
      notes: data.notes ? data.notes.trim() : null,
      passwordHash: data.passwordHash,
      driverSplitPercent: Number(data.driverSplitPercent),
      companySplitPercent: Number(data.companySplitPercent),
      isActive: data.isActive,
      mustChangePassword: true,
      currentChallenge: null,
      challengeExpiresAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.set(id, record);
    return this.toDomain(record);
  }

  public async update(
    id: string,
    data: Partial<CompanyProps> | Partial<AdminCompanyEntity>
  ): Promise<AdminCompanyEntity> {
    const record = this.store.get(id);
    if (!record) {
      throw new NotFoundError('Company', id);
    }

    if (data.companyName !== undefined) record.companyName = data.companyName.trim();
    if (data.contactPerson !== undefined) record.contactPerson = data.contactPerson.trim();
    if (data.contactEmail !== undefined) record.contactEmail = data.contactEmail.toLowerCase().trim();
    if (data.contactPhone !== undefined) record.contactPhone = data.contactPhone.trim();
    if (data.address !== undefined) record.address = data.address.trim();
    if (data.notes !== undefined) record.notes = data.notes ? data.notes.trim() : null;
    if (data.driverSplitPercent !== undefined) record.driverSplitPercent = Number(data.driverSplitPercent);
    if (data.companySplitPercent !== undefined) record.companySplitPercent = Number(data.companySplitPercent);
    if (data.isActive !== undefined) record.isActive = data.isActive;
    record.updatedAt = new Date();

    return this.toDomain(record);
  }

  public async updateStatus(id: string, isActive: boolean): Promise<AdminCompanyEntity> {
    const record = this.store.get(id);
    if (!record) {
      throw new NotFoundError('Company', id);
    }
    record.isActive = isActive;
    record.updatedAt = new Date();
    return this.toDomain(record);
  }

  public async updateSplits(
    id: string,
    driverSplitPercent: number,
    companySplitPercent: number
  ): Promise<AdminCompanyEntity> {
    const record = this.store.get(id);
    if (!record) {
      throw new NotFoundError('Company', id);
    }
    record.driverSplitPercent = Number(driverSplitPercent);
    record.companySplitPercent = Number(companySplitPercent);
    record.updatedAt = new Date();
    return this.toDomain(record);
  }
}

export class InMemoryCompanyAuthRepository implements ICompanyAuthRepository {
  public passkeys = new Map<string, CompanyPasskeyEntity>();
  public refreshTokens = new Map<
    string,
    { companyId: string; isRevoked: boolean; expiresAt: Date; ip?: string; ua?: string }
  >();
  public resetTokens = new Map<string, CompanyPasswordResetTokenEntity>();
  public loginLogs: CreateCompanyLoginLogRepoInput[] = [];

  constructor(private readonly store: Map<string, InMemoryCompanyRecord> = new Map()) {}

  private toAuthCompany(raw: InMemoryCompanyRecord): AuthCompanyEntity {
    return new AuthCompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.contactEmail,
      contactPhone: raw.contactPhone,
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.passwordHash,
      driverSplitPercent: raw.driverSplitPercent,
      companySplitPercent: raw.companySplitPercent,
      isActive: raw.isActive,
      mustChangePassword: raw.mustChangePassword,
      currentChallenge: raw.currentChallenge,
      challengeExpiresAt: raw.challengeExpiresAt,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  public async findCompanyByEmail(email: string): Promise<AuthCompanyEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const record of this.store.values()) {
      if (record.contactEmail.toLowerCase().trim() === normalized) {
        return this.toAuthCompany(record);
      }
    }
    return null;
  }

  public async findCompanyById(id: string): Promise<AuthCompanyEntity | null> {
    const record = this.store.get(id);
    return record ? this.toAuthCompany(record) : null;
  }

  public async changePassword(companyId: string, oldHash: string, newHash: string): Promise<boolean> {
    const record = this.store.get(companyId);
    if (!record || !record.isActive || record.passwordHash !== oldHash) return false;
    record.passwordHash = newHash;
    await this.revokeAllCompanyRefreshTokens(companyId);
    await this.invalidatePendingResetTokens(companyId);
    return true;
  }

  public async updatePasswordAndActivate(
    companyId: string,
    newPasswordHash: string
  ): Promise<AuthCompanyEntity> {
    const record = this.store.get(companyId);
    if (!record) {
      throw new NotFoundError('Company', companyId);
    }
    record.passwordHash = newPasswordHash;
    record.isActive = true;
    record.mustChangePassword = false;
    record.updatedAt = new Date();
    return this.toAuthCompany(record);
  }

  public async updateChallenge(
    companyId: string,
    challenge: string | null,
    expiresAt: Date | null
  ): Promise<void> {
    const record = this.store.get(companyId);
    if (!record) return;
    record.currentChallenge = challenge;
    record.challengeExpiresAt = expiresAt;
    record.updatedAt = new Date();
  }

  public async findPasskeysByCompanyId(companyId: string): Promise<CompanyPasskeyEntity[]> {
    return Array.from(this.passkeys.values()).filter((p) => p.companyId === companyId);
  }

  public async findPasskeyByCredentialId(credentialId: string): Promise<CompanyPasskeyEntity | null> {
    for (const p of this.passkeys.values()) {
      if (p.credentialId === credentialId) return p;
    }
    return null;
  }

  public async createPasskey(input: CreateCompanyPasskeyRepoInput): Promise<CompanyPasskeyEntity> {
    const id = randomUUID();
    const entity = new CompanyPasskeyEntity({
      id,
      companyId: input.companyId,
      credentialId: input.credentialId,
      publicKey: input.publicKey,
      counter: input.counter,
      deviceName: input.deviceName,
      deviceType: input.deviceType,
      backedUp: input.backedUp,
      transports: input.transports,
      createdAt: new Date(),
      lastUsedAt: null,
    });
    this.passkeys.set(id, entity);
    return entity;
  }

  public async updatePasskeyCounter(passkeyId: string, counter: bigint): Promise<void> {
    const existing = this.passkeys.get(passkeyId);
    if (!existing) return;
    const updated = new CompanyPasskeyEntity({
      id: existing.id,
      companyId: existing.companyId,
      credentialId: existing.credentialId,
      publicKey: existing.publicKey,
      counter,
      deviceName: existing.deviceName,
      deviceType: existing.deviceType,
      backedUp: existing.backedUp,
      transports: existing.transports,
      createdAt: existing.createdAt,
      lastUsedAt: new Date(),
    });
    this.passkeys.set(passkeyId, updated);
  }

  public async deletePasskey(passkeyId: string, companyId: string): Promise<boolean> {
    const existing = this.passkeys.get(passkeyId);
    if (existing && existing.companyId === companyId) {
      this.passkeys.delete(passkeyId);
      return true;
    }
    return false;
  }

  public async saveRefreshToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<void> {
    this.refreshTokens.set(tokenHash, {
      companyId,
      isRevoked: false,
      expiresAt,
      ip,
      ua,
    });
  }

  public async findRefreshToken(
    tokenHash: string
  ): Promise<{ companyId: string; isRevoked: boolean; expiresAt: Date } | null> {
    const token = this.refreshTokens.get(tokenHash);
    return token ? { companyId: token.companyId, isRevoked: token.isRevoked, expiresAt: token.expiresAt } : null;
  }

  public async revokeRefreshToken(tokenHash: string): Promise<void> {
    const token = this.refreshTokens.get(tokenHash);
    if (token) {
      token.isRevoked = true;
    }
  }

  public async revokeAllCompanyRefreshTokens(companyId: string): Promise<void> {
    for (const token of this.refreshTokens.values()) {
      if (token.companyId === companyId) {
        token.isRevoked = true;
      }
    }
  }

  public async createLoginLog(log: CreateCompanyLoginLogRepoInput): Promise<void> {
    this.loginLogs.push(log);
  }

  public async getLastLogin(companyId: string): Promise<Date | null> {
    const logs = this.loginLogs.filter((l) => l.companyId === companyId);
    return logs.length > 0 ? new Date() : null;
  }

  public async createPasswordResetToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<CompanyPasswordResetTokenEntity> {
    const entity = new CompanyPasswordResetTokenEntity({
      id: randomUUID(),
      companyId,
      tokenHash,
      isUsed: false,
      expiresAt,
      ipAddress: ip ?? null,
      userAgent: ua ?? null,
      createdAt: new Date(),
      usedAt: null,
    });
    this.resetTokens.set(tokenHash, entity);
    return entity;
  }

  public async findResetTokenByHash(tokenHash: string): Promise<CompanyPasswordResetTokenEntity | null> {
    return this.resetTokens.get(tokenHash) ?? null;
  }

  public async invalidatePendingResetTokens(companyId: string): Promise<void> {
    for (const [hash, token] of this.resetTokens.entries()) {
      if (token.companyId === companyId && !token.isUsed) {
        this.resetTokens.set(
          hash,
          new CompanyPasswordResetTokenEntity({
            id: token.id,
            companyId: token.companyId,
            tokenHash: token.tokenHash,
            isUsed: true,
            expiresAt: token.expiresAt,
            ipAddress: token.ipAddress,
            userAgent: token.userAgent,
            createdAt: token.createdAt,
            usedAt: token.usedAt,
          })
        );
      }
    }
  }

  public async executeAtomicPasswordReset(input: {
    tokenHash: string;
    newPasswordHash: string;
    mustChangePassword: boolean;
    isActive: boolean;
    ip?: string;
    ua?: string;
  }): Promise<AuthCompanyEntity> {
    const tokenRecord = this.resetTokens.get(input.tokenHash);
    if (!tokenRecord || tokenRecord.isUsed || tokenRecord.expiresAt < new Date()) {
      throw new BadRequestError('Invalid or expired password reset link');
    }

    const company = this.store.get(tokenRecord.companyId);
    if (!company) {
      throw new NotFoundError('Company', tokenRecord.companyId);
    }

    this.resetTokens.set(
      input.tokenHash,
      new CompanyPasswordResetTokenEntity({
        id: tokenRecord.id,
        companyId: tokenRecord.companyId,
        tokenHash: tokenRecord.tokenHash,
        isUsed: true,
        expiresAt: tokenRecord.expiresAt,
        ipAddress: tokenRecord.ipAddress,
        userAgent: tokenRecord.userAgent,
        createdAt: tokenRecord.createdAt,
        usedAt: new Date(),
      })
    );

    for (const refresh of this.refreshTokens.values()) {
      if (refresh.companyId === company.id) {
        refresh.isRevoked = true;
      }
    }

    company.passwordHash = input.newPasswordHash;
    company.mustChangePassword = input.mustChangePassword;
    company.isActive = input.isActive;
    company.updatedAt = new Date();

    return this.toAuthCompany(company);
  }
}

export function createInMemoryCompanyTestHarness() {
  const store = new Map<string, InMemoryCompanyRecord>();
  const companiesRepo = new InMemoryCompaniesRepository(store);
  const companyAuthRepo = new InMemoryCompanyAuthRepository(store);

  const prismaMock = {
    company: {
      findUnique: async ({ where }: { where: { id?: string; contactEmail?: string } }) => {
        if (where.id) {
          const rec = store.get(where.id);
          return rec ? { ...rec } : null;
        }
        if (where.contactEmail) {
          const normalized = where.contactEmail.toLowerCase().trim();
          for (const rec of store.values()) {
            if (rec.contactEmail === normalized) return { ...rec };
          }
        }
        return null;
      },
    },
    companyPasswordResetToken: {
      findFirst: async ({ where }: { where: { companyId: string; isUsed?: boolean } }) => {
        for (const token of companyAuthRepo.resetTokens.values()) {
          if (
            token.companyId === where.companyId &&
            (where.isUsed === undefined || token.isUsed === where.isUsed)
          ) {
            return {
              id: token.id,
              companyId: token.companyId,
              tokenHash: token.tokenHash,
              isUsed: token.isUsed,
              expiresAt: token.expiresAt,
            };
          }
        }
        return null;
      },
    },
  };

  return {
    store,
    companiesRepo,
    companyAuthRepo,
    prismaMock,
  };
}
