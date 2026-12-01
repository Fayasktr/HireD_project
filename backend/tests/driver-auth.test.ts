import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  process.env.TWILIO_ACCOUNT_SID = 'AC00000000000000000000000000000000';
  process.env.TWILIO_AUTH_TOKEN = 'test-token';
  process.env.TWILIO_VERIFY_SERVICE_SID = 'test-service';
  process.env.ONBOARDING_JWT_SECRET = 'test-onboarding-secret-at-least-16-chars';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-16-chars';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-16-chars';
  process.env.JWT_PASSWORD_RESET_SECRET = 'test-password-reset-secret-at-least-16-chars';
});
const { createVerification } = vi.hoisted(() => ({
  createVerification: vi.fn().mockResolvedValue({ status: 'pending' }),
}));
vi.mock('../src/config/twilio.config.js', () => ({ twilioClient: { verify: { v2: { services: () => ({ verifications: { create: createVerification }, verificationChecks: { create: vi.fn().mockResolvedValue({ status: 'approved' }) } }) } } } }));
import argon2 from 'argon2';
import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../src/shared/errors/app.error.js';
import { DriverAuthService } from '../src/modules/driver-auth/services/driver-auth.service.js';
import { PrismaDriverAuthRepository, type DriverRecord, type IDriverAuthRepository } from '@modules/driver-auth/repositories/driver-auth.repository.js';
import type { DriverProfile } from '../src/modules/driver-auth/types/driver-auth.types.js';
import { onboardingTokenService } from '../src/modules/driver-onboarding/services/onboarding-token.service.js';

function makeRepository(existing = false): IDriverAuthRepository {
  const driver: DriverRecord = { id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash: 'hash', status: 'PENDING_ONBOARDING' };
  const repository: IDriverAuthRepository = {
    isRegistrationContactInUse: vi.fn().mockResolvedValue(existing),
    findByEmail: vi.fn().mockResolvedValue(null),
    findByPhone: vi.fn().mockResolvedValue(existing ? { ...driver, id: 'existing' } : null),
    findById: vi.fn().mockResolvedValue(null),
    findProfileById: vi.fn().mockResolvedValue(null),
    createDriver: vi.fn().mockResolvedValue(driver),
    upsertDriverDevice: vi.fn().mockResolvedValue(undefined),
    deactivateDriverDevice: vi.fn().mockResolvedValue(undefined),
    createRefreshToken: vi.fn().mockResolvedValue(undefined),
    findRefreshToken: vi.fn().mockResolvedValue(null),
    revokeRefreshToken: vi.fn().mockResolvedValue(true),
    updatePassword: vi.fn().mockResolvedValue(undefined),
    revokeAllRefreshTokens: vi.fn().mockResolvedValue(undefined),
  };
  return repository;
}

function makeSessionRepository(driver: DriverRecord): IDriverAuthRepository {
  const refreshTokens = new Map<string, any>();
  return {
    isRegistrationContactInUse: vi.fn().mockResolvedValue(false),
    findByEmail: vi.fn().mockResolvedValue(driver),
    findByPhone: vi.fn().mockResolvedValue(driver),
    findById: vi.fn().mockResolvedValue(driver),
    findProfileById: vi.fn().mockResolvedValue(null),
    createDriver: vi.fn().mockResolvedValue(driver),
    upsertDriverDevice: vi.fn().mockResolvedValue(undefined),
    deactivateDriverDevice: vi.fn().mockResolvedValue(undefined),
    createRefreshToken: vi.fn(async (driverId, tokenHash, expiresAt) => {
      refreshTokens.set(tokenHash, { driverId, tokenHash, expiresAt, isRevoked: false, driver: { id: driverId, email: driver.email, phone: driver.phone, status: driver.status } });
    }),
    findRefreshToken: vi.fn(async (tokenHash) => refreshTokens.get(tokenHash) ?? null),
    revokeRefreshToken: vi.fn(async (tokenHash) => {
      const token = refreshTokens.get(tokenHash);
      if (!token || token.isRevoked) return false;
      token.isRevoked = true;
      return true;
    }),
    updatePassword: vi.fn(async (_driverId, passwordHash) => { driver.passwordHash = passwordHash; }),
    revokeAllRefreshTokens: vi.fn(async (driverId) => {
      for (const finalToken of refreshTokens.values()) if (finalToken.driverId === driverId) finalToken.isRevoked = true;
    }),
  };
}

describe('Driver authentication', () => {
  beforeEach(() => {
    createVerification.mockClear();
  });

  it('sends an OTP only when the phone is not already registered', async () => {
    const repository = makeRepository();
    await new DriverAuthService(repository).sendOtp(' +919999999999 ');

    expect(repository.findByPhone).toHaveBeenCalledWith('+919999999999');
    expect(createVerification).toHaveBeenCalledWith({ to: '+919999999999', channel: 'sms' });
  });

  it('does not send an OTP to an already registered phone', async () => {
    const repository = makeRepository(true);
    await expect(new DriverAuthService(repository).sendOtp('+919999999999')).rejects.toBeInstanceOf(ConflictError);
    expect(createVerification).not.toHaveBeenCalled();
  });

  it('registers a driver after Firebase phone verification', async () => {
    const repository = makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+91XXXXXXXXXX', passwordHash: 'hash', status: 'PENDING_ONBOARDING' });
    const service = new DriverAuthService(repository);
    const result = await service.register({
      name: 'Driver Name', email: 'DRIVER@example.com', phone: '+91XXXXXXXXXX', password: 'password123', otp: '123456',
    });

    expect(result).toMatchObject({ driverId: 'driver-1', status: 'PENDING', nextStep: 'VEHICLE' });
    expect(result.onboardingToken).toEqual(expect.any(String));
    expect(result.refreshToken).toEqual(expect.any(String));
    await expect(onboardingTokenService.verify(result.onboardingToken)).resolves.toBe('driver-1');
    const refreshed = await service.refresh({ refreshToken: result.refreshToken });
    expect(refreshed.onboardingToken).toEqual(expect.any(String));
    await expect(onboardingTokenService.verify(refreshed.onboardingToken!)).resolves.toBe('driver-1');
    expect(refreshed.refreshToken).not.toBe(result.refreshToken);
    expect(repository.createDriver).toHaveBeenCalledWith(expect.objectContaining({ email: 'driver@example.com', passwordHash: expect.stringContaining('$argon2id$') }));
  });

  it('verifies a phone OTP', async () => {
    const service = new DriverAuthService(makeRepository());
    await expect(service.verifyOtp({ phone: ' +91XXXXXXXXXX ', otp: '123456' })).resolves.toBeUndefined();
  });

  it('sends a reset OTP only to registered phones without revealing unknown phones', async () => {
    const registered = makeRepository(true);
    await new DriverAuthService(registered).sendPasswordResetOtp('+919999999999');
    expect(createVerification).toHaveBeenCalledWith({ to: '+919999999999', channel: 'sms' });

    createVerification.mockClear();
    await new DriverAuthService(makeRepository()).sendPasswordResetOtp('+911111111111');
    expect(createVerification).not.toHaveBeenCalled();
  });

  it('resets a password after OTP verification and invalidates existing sessions', async () => {
    const previousHash = await argon2.hash('password123', { type: argon2.argon2id });
    const repository = makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash: previousHash, status: 'ACTIVE' });
    const service = new DriverAuthService(repository);
    const session = await service.login({ email: 'driver@example.com', password: 'password123' });

    const { resetToken } = await service.verifyPasswordResetOtp({ phone: '+919999999999', otp: '123456' });
    await service.resetPassword({ resetToken, newPassword: 'new-password123' });

    await expect(service.login({ email: 'driver@example.com', password: 'password123' })).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(service.login({ email: 'driver@example.com', password: 'new-password123' })).resolves.toMatchObject({ driver: { id: 'driver-1' } });
    await expect(service.refresh({ refreshToken: session.refreshToken })).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(service.resetPassword({ resetToken, newPassword: 'another-password123' })).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('rejects an invalid onboarding token', async () => {
    await expect(onboardingTokenService.verify('not-a-jwt')).rejects.toBeInstanceOf(UnauthorizedError);
  });

  describe('registration contact conflicts', () => {
    const dto = {
      name: 'Driver Name', email: 'DRIVER@example.com', phone: '+919999999999', password: 'password123', otp: '123456',
    };
    const conflict = { statusCode: 409, errorCode: 'CONFLICT', message: 'This email or phone is already in use' };

    it('checks all users for duplicate contact details before creating a driver', async () => {
      const findFirst = vi.fn().mockResolvedValue({ id: 'staff-user' });
      const $transaction = vi.fn();
      const prisma = { user: { findFirst }, $transaction } as unknown as PrismaClient;
      const service = new DriverAuthService(new PrismaDriverAuthRepository(prisma));

      await expect(service.register(dto)).rejects.toMatchObject(conflict);
      expect(findFirst).toHaveBeenCalledWith({
        where: { OR: [{ email: 'driver@example.com' }, { phone: dto.phone }] },
        select: { id: true },
      });
      expect($transaction).not.toHaveBeenCalled();
    });

    it.each(['phone', 'email', 'driver_code'])('handles a Prisma unique violation on %s', async (field) => {
      const error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
        meta: { target: [field] },
      });
      const prisma = {
        user: { findFirst: vi.fn().mockResolvedValue(null) },
        $transaction: vi.fn().mockRejectedValue(error),
      } as unknown as PrismaClient;
      const service = new DriverAuthService(new PrismaDriverAuthRepository(prisma));

      if (field === 'driver_code') {
        await expect(service.register(dto)).rejects.toBe(error);
      } else {
        await expect(service.register(dto)).rejects.toMatchObject(conflict);
      }
    });
  });

  it.each(['PENDING_ONBOARDING', 'PENDING_REVIEW', 'ACTIVE'] as const)('logs in a %s driver and issues the expected session', async (status) => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const service = new DriverAuthService(makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status }));
    const session = await service.login({ email: ' DRIVER@EXAMPLE.COM ', password: 'password123' });

    expect(session.driver).toEqual({ id: 'driver-1', phone: '+919999999999', status });
    expect(session.accessToken).toEqual(expect.any(String));
    expect(session.refreshToken).toEqual(expect.any(String));
    expect(Boolean(session.onboardingToken)).toBe(status !== 'ACTIVE');
  });

  it('persists FCM token with platform on successful login', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const repo = makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'ACTIVE' });
    const service = new DriverAuthService(repo);

    await service.login({
      email: 'driver@example.com',
      password: 'password123',
      fcmToken: 'fcm-valid-device-token-12345',
      platform: 'ios',
    });

    expect(repo.upsertDriverDevice).toHaveBeenCalledWith(
      'driver-1',
      'fcm-valid-device-token-12345',
      'IOS',
    );
  });

  it('persists FCM token with default ANDROID platform on registration', async () => {
    const repo = makeRepository();
    const service = new DriverAuthService(repo);

    await service.register({
      name: 'Driver Name',
      email: 'newdriver@example.com',
      phone: '+919999999999',
      password: 'password123',
      otp: '123456',
      fcmToken: 'fcm-registration-token-67890',
      platform: 'android',
    });

    expect(repo.upsertDriverDevice).toHaveBeenCalledWith(
      'driver-1',
      'fcm-registration-token-67890',
      'ANDROID',
    );
  });

  it('skips device upsert when fcmToken is not supplied', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const repo = makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'ACTIVE' });
    const service = new DriverAuthService(repo);

    await service.login({
      email: 'driver@example.com',
      password: 'password123',
    });

    expect(repo.upsertDriverDevice).not.toHaveBeenCalled();
  });

  it('uses a generic error for an unknown email or incorrect password', async () => {
    const service = new DriverAuthService(makeRepository());
    await expect(service.login({ email: 'driver@example.com', password: 'wrong' })).rejects.toMatchObject({
      statusCode: 401, message: 'Invalid email or password',
    });
  });

  it('does not allow suspended drivers to log in', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const service = new DriverAuthService(makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'SUSPENDED' }));
    await expect(service.login({ email: 'driver@example.com', password: 'password123' })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rotates refresh tokens and rejects the consumed token', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const service = new DriverAuthService(makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'ACTIVE' }));
    const session = await service.login({ email: 'driver@example.com', password: 'password123' });
    const refreshed = await service.refresh({ refreshToken: session.refreshToken });

    expect(refreshed.refreshToken).not.toBe(session.refreshToken);
    await expect(service.refresh({ refreshToken: session.refreshToken })).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('returns a renewed onboarding token when a pending driver refreshes their session', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const service = new DriverAuthService(makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'PENDING_ONBOARDING' }));
    const session = await service.login({ email: 'driver@example.com', password: 'password123' });
    const refreshed = await service.refresh({ refreshToken: session.refreshToken });

    expect(refreshed.onboardingToken).toEqual(expect.any(String));
    await expect(onboardingTokenService.verify(refreshed.onboardingToken!)).resolves.toBe('driver-1');
    expect(refreshed.refreshToken).not.toBe(session.refreshToken);
  });

  it('revokes refresh tokens on logout and deactivates device if fcmToken is provided', async () => {
    const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
    const repo = makeSessionRepository({ id: 'driver-1', email: 'driver@example.com', phone: '+919999999999', passwordHash, status: 'ACTIVE' });
    const service = new DriverAuthService(repo);
    const session = await service.login({ email: 'driver@example.com', password: 'password123' });
    await service.logout({ refreshToken: session.refreshToken, fcmToken: 'fcm-device-token-12345' });
    await expect(service.refresh({ refreshToken: session.refreshToken })).rejects.toBeInstanceOf(UnauthorizedError);
    expect(repo.deactivateDriverDevice).toHaveBeenCalledWith('fcm-device-token-12345');
  });

  it('registers rotated device token via registerDeviceToken', async () => {
    const repo = makeRepository();
    const service = new DriverAuthService(repo);
    await service.registerDeviceToken('driver-1', { fcmToken: 'new-rotated-fcm-token-12345', platform: 'android' });
    expect(repo.upsertDriverDevice).toHaveBeenCalledWith('driver-1', 'new-rotated-fcm-token-12345', 'ANDROID');
  });

  it('returns the authenticated driver profile without authentication secrets', async () => {
    const profile: DriverProfile = {
      id: 'driver-1', driverCode: 'DRV-12345678', fullName: 'Driver Name', email: 'driver@example.com', phone: '+919999999999', status: 'ACTIVE',
      profileImageUrl: null, zone: 'Pune', vehicleTypes: ['PICKUP'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'],
    };
    const repository = makeRepository();
    repository.findProfileById = vi.fn().mockResolvedValue(profile);

    await expect(new DriverAuthService(repository).getProfile('driver-1')).resolves.toEqual(profile);
    expect(repository.findProfileById).toHaveBeenCalledWith('driver-1');
  });
});
