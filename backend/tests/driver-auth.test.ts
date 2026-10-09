import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  process.env.TWILIO_ACCOUNT_SID = 'test-account';
  process.env.TWILIO_AUTH_TOKEN = 'test-token';
  process.env.TWILIO_VERIFY_SERVICE_SID = 'test-service';
  process.env.ONBOARDING_JWT_SECRET = 'test-onboarding-secret-at-least-16-chars';
});
vi.mock('../src/config/twilio.config.js', () => ({ twilioClient: { verify: { v2: { services: () => ({ verificationChecks: { create: vi.fn().mockResolvedValue({ status: 'approved' }) } }) } } } }));
import { ConflictError, UnauthorizedError } from '../src/shared/errors/app.error.js';
import { DriverAuthService } from '../src/modules/driver-auth/driver-auth.service.js';
import type { IDriverAuthRepository } from '../src/modules/driver-auth/driver-auth.repository.js';
import { onboardingTokenService } from '../src/modules/driver-onboarding/onboarding-token.service.js';

function makeRepository(existing = false): IDriverAuthRepository {
  const repository: IDriverAuthRepository = {
    findByEmailOrPhone: vi.fn().mockResolvedValue(existing ? { id: 'existing', status: 'PENDING_ONBOARDING' } : null),
    createDriver: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'PENDING_ONBOARDING' }),
  };
  return repository;
}

describe('Driver authentication', () => {
  it('registers a driver after Firebase phone verification', async () => {
    const repository = makeRepository();
    const result = await new DriverAuthService(repository).register({
      name: 'Driver Name', email: 'DRIVER@example.com', phone: '+91XXXXXXXXXX', password: 'password123', otp: '123456',
    });

    expect(result).toMatchObject({ driverId: 'driver-1', status: 'PENDING', nextStep: 'UPLOAD_DOCUMENTS' });
    expect(result.onboardingToken).toEqual(expect.any(String));
    await expect(onboardingTokenService.verify(result.onboardingToken)).resolves.toBe('driver-1');
    expect(repository.createDriver).toHaveBeenCalledWith(expect.objectContaining({ email: 'driver@example.com', passwordHash: expect.stringContaining('$argon2id$') }));
  });

  it('verifies a phone OTP', async () => {
    const service = new DriverAuthService(makeRepository());
    await expect(service.verifyOtp({ phone: ' +91XXXXXXXXXX ', otp: '123456' })).resolves.toBeUndefined();
  });

  it('rejects an invalid onboarding token', async () => {
    await expect(onboardingTokenService.verify('not-a-jwt')).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('rejects duplicate email or phone details', async () => {
    const repository = makeRepository(true);
    await expect(new DriverAuthService(repository).register({
      name: 'Driver Name', email: 'driver@example.com', phone: '+91XXXXXXXXXX', password: 'password123', otp: '123456',
    })).rejects.toBeInstanceOf(ConflictError);
    expect(repository.createDriver).not.toHaveBeenCalled();
  });
});
