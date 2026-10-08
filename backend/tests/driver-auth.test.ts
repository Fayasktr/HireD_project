import argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../src/shared/errors/app.error.js';
import { DriverAuthService } from '../src/modules/driver-auth/driver-auth.service.js';
import type { IDriverAuthRepository } from '../src/modules/driver-auth/driver-auth.repository.js';

function makeRepository(existing = false): IDriverAuthRepository & { otp?: { hash: string; expiresAt: Date } } {
  const repository: IDriverAuthRepository & { otp?: { hash: string; expiresAt: Date } } = {
    otp: undefined,
    findByEmailOrPhone: vi.fn().mockResolvedValue(existing ? { id: 'existing', status: 'PENDING_ONBOARDING' } : null),
    createDriver: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'PENDING_ONBOARDING' }),
    createOtp: vi.fn().mockImplementation(async (_driverId: string, hash: string, expiresAt: Date) => {
      repository.otp = { hash, expiresAt };
    }),
  };
  return repository;
}

describe('Driver authentication', () => {
  it('registers a driver with Argon2id password and OTP hashes', async () => {
    const repository = makeRepository();
    const result = await new DriverAuthService(repository).register({
      name: 'Driver Name', email: 'DRIVER@example.com', phone: '+91XXXXXXXXXX', password: 'password123',
    });

    expect(result).toEqual({ driverId: 'driver-1', status: 'PENDING', nextStep: 'VERIFY_OTP' });
    expect(repository.createDriver).toHaveBeenCalledWith(expect.objectContaining({ email: 'driver@example.com', passwordHash: expect.stringContaining('$argon2id$') }));
    expect(repository.otp?.hash).toContain('$argon2id$');
    expect(repository.otp?.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects duplicate email or phone details', async () => {
    const repository = makeRepository(true);
    await expect(new DriverAuthService(repository).register({
      name: 'Driver Name', email: 'driver@example.com', phone: '+91XXXXXXXXXX', password: 'password123',
    })).rejects.toBeInstanceOf(ConflictError);
    expect(repository.createDriver).not.toHaveBeenCalled();
  });
});
