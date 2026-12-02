import { describe, expect, it, vi } from 'vitest';
import {
  AccountSuspendedError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../src/shared/errors/app.error';
import { DriverOnlineStatusService } from '../src/modules/driver-online-status/services/driver-online-status.service';
import { IDriverOnlineStatusRepository } from '../src/modules/driver-online-status/types/driver-online-status.types';

function makeRepository(
  overrides: Partial<IDriverOnlineStatusRepository> = {},
): IDriverOnlineStatusRepository {
  return {
    findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'ACTIVE', isOnline: false }),
    findOfflineGuard: vi.fn().mockResolvedValue({ hasOngoingTrip: false }),
    updateOnlineStatus: vi.fn().mockImplementation(async (_id: string, isOnline: boolean) => ({ isOnline })),
    ...overrides,
  };
}

describe('DriverOnlineStatusService', () => {
  it('returns the current online status for the authenticated driver', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'ACTIVE', isOnline: true }),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.get('driver-1')).resolves.toEqual({ isOnline: true });
  });

  it('marks an active driver online', async () => {
    const repository = makeRepository();
    const service = new DriverOnlineStatusService(repository);

    await expect(service.update('driver-1', { isOnline: true })).resolves.toEqual({ isOnline: true });
    expect(repository.updateOnlineStatus).toHaveBeenCalledWith('driver-1', true);
  });

  it('marks a driver offline when no trip is ongoing', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'ACTIVE', isOnline: true }),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.update('driver-1', { isOnline: false })).resolves.toEqual({ isOnline: false });
    expect(repository.findOfflineGuard).toHaveBeenCalledWith('driver-1');
    expect(repository.findById).not.toHaveBeenCalled();
  });

  it('rejects going offline while a trip is ongoing', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'ACTIVE', isOnline: true }),
      findOfflineGuard: vi.fn().mockResolvedValue({ hasOngoingTrip: true }),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.update('driver-1', { isOnline: false })).rejects.toBeInstanceOf(ConflictError);
    expect(repository.updateOnlineStatus).not.toHaveBeenCalled();
  });

  it('rejects going online when the driver is not yet active', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'PENDING_REVIEW', isOnline: false }),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.update('driver-1', { isOnline: true })).rejects.toBeInstanceOf(BadRequestError);
  });

  it('rejects going online when the driver is suspended', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue({ id: 'driver-1', status: 'SUSPENDED', isOnline: false }),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.update('driver-1', { isOnline: true })).rejects.toBeInstanceOf(AccountSuspendedError);
  });

  it('throws when the driver no longer exists', async () => {
    const repository = makeRepository({
      findById: vi.fn().mockResolvedValue(null),
      findOfflineGuard: vi.fn().mockResolvedValue(null),
    });
    const service = new DriverOnlineStatusService(repository);

    await expect(service.get('missing')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.update('missing', { isOnline: false })).rejects.toBeInstanceOf(NotFoundError);
    expect(repository.updateOnlineStatus).not.toHaveBeenCalled();
  });
});
