/**
 * ==============================================================================
 * Unit Tests: Company Passkey Service & WebAuthn Invariants
 * File: backend/tests/unit/company-passkey.service.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  CompanyPasskeyService,
  ICompanyAuthRepository,
  CompanyEntity,
  CompanyPasskeyEntity,
  CreateCompanyPasskeyRepoInput,
  CompanyTokenService,
} from '../../src/modules/company-auth/index.js';
import {
  BadRequestError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../src/shared/errors/app.error.js';

class InMemoryCompanyPasskeyRepository implements ICompanyAuthRepository {
  public companies = new Map<string, CompanyEntity>();
  public passkeys = new Map<string, CompanyPasskeyEntity>();

  public async findCompanyByEmail(email: string): Promise<CompanyEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const c of this.companies.values()) {
      if (c.contactEmail === normalized) return c;
    }
    return null;
  }

  public async findCompanyById(id: string): Promise<CompanyEntity | null> {
    return this.companies.get(id) ?? null;
  }

  public async updatePasswordAndActivate(): Promise<CompanyEntity> {
    throw new Error('Not implemented');
  }

  public async updateChallenge(
    companyId: string,
    challenge: string | null,
    expiresAt: Date | null
  ): Promise<void> {
    const existing = this.companies.get(companyId);
    if (!existing) return;
    const updated = new CompanyEntity({
      id: existing.id,
      companyName: existing.companyName,
      contactPerson: existing.contactPerson,
      contactEmail: existing.contactEmail,
      contactPhone: existing.contactPhone,
      address: existing.address,
      notes: existing.notes,
      passwordHash: existing.passwordHash,
      driverSplitPercent: existing.driverSplitPercent,
      companySplitPercent: existing.companySplitPercent,
      isActive: existing.isActive,
      mustChangePassword: existing.mustChangePassword,
      currentChallenge: challenge,
      challengeExpiresAt: expiresAt,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.companies.set(companyId, updated);
  }

  public async findPasskeysByCompanyId(companyId: string): Promise<CompanyPasskeyEntity[]> {
    const list: CompanyPasskeyEntity[] = [];
    for (const p of this.passkeys.values()) {
      if (p.companyId === companyId) list.push(p);
    }
    return list;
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

  public async updatePasskeyCounter(): Promise<void> {}
  public async deletePasskey(passkeyId: string, companyId: string): Promise<boolean> {
    const existing = this.passkeys.get(passkeyId);
    if (existing && existing.companyId === companyId) {
      this.passkeys.delete(passkeyId);
      return true;
    }
    return false;
  }
  public async saveRefreshToken(): Promise<void> {}
  public async findRefreshToken(): Promise<null> { return null; }
  public async revokeRefreshToken(): Promise<void> {}
  public async revokeAllCompanyRefreshTokens(): Promise<void> {}
  public async createLoginLog(): Promise<void> {}
  public async changePassword(): Promise<boolean> { return false; }
  public async createPasswordResetToken(): Promise<any> { throw new Error('Not implemented'); }
  public async findResetTokenByHash(): Promise<null> { return null; }
  public async invalidatePendingResetTokens(): Promise<void> {}
  public async executeAtomicPasswordReset(): Promise<CompanyEntity> { throw new Error('Not implemented'); }
  public async getLastLogin(): Promise<Date | null> { return null; }
}

describe('CompanyPasskeyService Unit Tests', () => {
  let repository: InMemoryCompanyPasskeyRepository;
  let service: CompanyPasskeyService;
  let companyId: string;

  beforeEach(() => {
    repository = new InMemoryCompanyPasskeyRepository();
    service = new CompanyPasskeyService(repository, new CompanyTokenService());
    companyId = randomUUID();

    const company = new CompanyEntity({
      id: companyId,
      companyName: 'Express Cargo Hub',
      contactPerson: 'Arun Varma',
      contactEmail: 'desk@expresscargo.in',
      contactPhone: '+919847223344',
      address: 'Harbor Road, Willingdon Island, Kochi',
      notes: null,
      passwordHash: 'dummy_hash',
      driverSplitPercent: 70,
      companySplitPercent: 30,
      isActive: true,
      mustChangePassword: false,
      currentChallenge: null,
      challengeExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    repository.companies.set(companyId, company);
  });

  describe('Registration Options Generation', () => {
    it('generates WebAuthn registration options and persists 5-minute challenge', async () => {
      const options = await service.generateRegistrationOptions(companyId);

      expect(options.challenge).toBeDefined();
      expect(options.rp.name).toBeDefined();
      expect(options.user.name).toBe('desk@expresscargo.in');

      // Verify challenge was saved on company
      const updated = await repository.findCompanyById(companyId);
      expect(updated?.currentChallenge).toBe(options.challenge);
      expect(updated?.challengeExpiresAt).toBeDefined();
    });

    it('rejects registration options when account is not activated (mustChangePassword=true)', async () => {
      const unactivated = new CompanyEntity({
        id: companyId,
        companyName: 'Express Cargo Hub',
        contactPerson: 'Arun Varma',
        contactEmail: 'desk@expresscargo.in',
        contactPhone: '+919847223344',
        address: 'Harbor Road, Willingdon Island, Kochi',
        notes: null,
        passwordHash: 'dummy_hash',
        driverSplitPercent: 70,
        companySplitPercent: 30,
        isActive: false,
        mustChangePassword: true,
        currentChallenge: null,
        challengeExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.companies.set(companyId, unactivated);

      await expect(service.generateRegistrationOptions(companyId)).rejects.toThrow(
        UnauthorizedError
      );
    });
  });

  describe('Login Options Generation', () => {
    it('rejects login options if company has 0 passkeys registered', async () => {
      await expect(service.generateLoginOptions('desk@expresscargo.in')).rejects.toThrow(
        BadRequestError
      );
    });

    it('rejects login options for non-existent company email', async () => {
      await expect(service.generateLoginOptions('unknown@expresscargo.in')).rejects.toThrow(
        InvalidCredentialsError
      );
    });

    it('generates login options when at least one passkey is registered', async () => {
      // Register a passkey
      await repository.createPasskey({
        companyId,
        credentialId: 'cred_test_123',
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0n,
        deviceName: 'Workstation Mac Mini',
        deviceType: 'singleDevice',
        backedUp: false,
        transports: ['internal'],
      });

      const options = await service.generateLoginOptions('desk@expresscargo.in');
      expect(options.challenge).toBeDefined();
      expect(options.allowCredentials?.length).toBe(1);
      expect(options.allowCredentials?.[0].id).toBe('cred_test_123');
    });
  });

  describe('Passkey Device Management', () => {
    it('lists registered passkeys and revokes a passkey', async () => {
      const p1 = await repository.createPasskey({
        companyId,
        credentialId: 'cred_1',
        publicKey: new Uint8Array([1]),
        counter: 0n,
        deviceName: 'Office iMac',
        deviceType: 'singleDevice',
        backedUp: false,
        transports: ['internal'],
      });

      const list = await service.listPasskeys(companyId);
      expect(list.length).toBe(1);
      expect(list[0].deviceName).toBe('Office iMac');

      await service.revokePasskey(companyId, p1.id);

      const afterRevoke = await service.listPasskeys(companyId);
      expect(afterRevoke.length).toBe(0);
    });

    it('throws NotFoundError when revoking non-existent passkey', async () => {
      await expect(service.revokePasskey(companyId, randomUUID())).rejects.toThrow(NotFoundError);
    });
  });
});
