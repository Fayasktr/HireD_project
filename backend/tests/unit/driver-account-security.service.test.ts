import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../../src/shared/errors/app.error.js';
import { IDriverAccountSecurityRepository } from '../../src/modules/driver-details/repositories/driver-account-security.repository.js';
import { DriverAccountSecurityService } from '../../src/modules/driver-details/services/driver-account-security.service.js';
import { IEmailOtpVerifier } from '../../src/modules/driver-details/services/email-otp.verifier.js';
import { IPhoneOtpVerifier } from '../../src/modules/driver-auth/services/phone-otp.verifier.js';
import { IPasswordHasher } from '../../src/shared/security/password-hasher.js';

function makeRepo(overrides: Partial<IDriverAccountSecurityRepository> = {}): IDriverAccountSecurityRepository {
  return {
    findAccountByDriverId: vi.fn().mockResolvedValue({
      driverId: 'driver-1',
      userId: 'user-1',
      email: 'old@example.com',
      emailVerified: false,
      phone: '+919876543210',
      passwordHash: 'hash',
    }),
    findUserIdByEmail: vi.fn().mockResolvedValue(null),
    findUserIdByPhone: vi.fn().mockResolvedValue(null),
    updateUserEmail: vi.fn(),
    updateUserPhone: vi.fn(),
    updatePasswordHash: vi.fn(),
    ...overrides,
  };
}

describe('DriverAccountSecurityService', () => {
  const phoneOtp: IPhoneOtpVerifier = { send: vi.fn(), check: vi.fn() };
  const emailOtp: IEmailOtpVerifier = { send: vi.fn(), check: vi.fn() };
  const hasher: IPasswordHasher = {
    hash: vi.fn().mockResolvedValue('new-hash'),
    verify: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows email send to current address when not verified', async () => {
    const repo = makeRepo();
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await service.sendEmailOtp('driver-1', 'old@example.com');
    expect(emailOtp.send).toHaveBeenCalledWith('driver-1', 'old@example.com');
  });

  it('rejects email send to current address when already verified', async () => {
    const repo = makeRepo({
      findAccountByDriverId: vi.fn().mockResolvedValue({
        driverId: 'driver-1',
        userId: 'user-1',
        email: 'old@example.com',
        emailVerified: true,
        phone: '+919876543210',
        passwordHash: 'hash',
      }),
    });
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await expect(service.sendEmailOtp('driver-1', 'old@example.com')).rejects.toBeInstanceOf(BadRequestError);
    expect(emailOtp.send).not.toHaveBeenCalled();
  });

  it('sends email otp when email differs', async () => {
    const repo = makeRepo();
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await service.sendEmailOtp('driver-1', 'new@example.com');
    expect(emailOtp.send).toHaveBeenCalledWith('driver-1', 'new@example.com');
  });

  it('rejects email owned by another user', async () => {
    const repo = makeRepo({
      findUserIdByEmail: vi.fn().mockResolvedValue('other-user'),
    });
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await expect(service.sendEmailOtp('driver-1', 'taken@example.com')).rejects.toBeInstanceOf(ConflictError);
  });

  it('verifies email otp and updates user email', async () => {
    const repo = makeRepo();
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await service.verifyEmailOtp('driver-1', 'new@example.com', '123456');
    expect(emailOtp.check).toHaveBeenCalledWith('driver-1', 'new@example.com', '123456');
    expect(repo.updateUserEmail).toHaveBeenCalledWith('user-1', 'new@example.com');
  });

  it('rejects phone send when phone is unchanged', async () => {
    const repo = makeRepo();
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await expect(service.sendPhoneOtp('driver-1', '+919876543210')).rejects.toBeInstanceOf(BadRequestError);
    expect(phoneOtp.send).not.toHaveBeenCalled();
  });

  it('changes password when current password matches', async () => {
    const repo = makeRepo();
    const service = new DriverAccountSecurityService(repo, phoneOtp, emailOtp, hasher);
    await service.changePassword('driver-1', 'old-pass', 'new-pass-1');
    expect(hasher.verify).toHaveBeenCalledWith('hash', 'old-pass');
    expect(hasher.hash).toHaveBeenCalledWith('new-pass-1');
    expect(repo.updatePasswordHash).toHaveBeenCalledWith('user-1', 'new-hash');
  });

  it('rejects change password when current password is wrong', async () => {
    const badHasher: IPasswordHasher = {
      hash: vi.fn(),
      verify: vi.fn().mockResolvedValue(false),
    };
    const service = new DriverAccountSecurityService(makeRepo(), phoneOtp, emailOtp, badHasher);
    await expect(service.changePassword('driver-1', 'wrong', 'new-pass-1')).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});
