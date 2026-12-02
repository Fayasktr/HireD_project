import {
  AccountSuspendedError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../shared/errors/app.error';
import {
  DriverOnlineStatusResponse,
  IDriverOnlineStatusRepository,
  UpdateOnlineStatusDto,
} from '../types/driver-online-status.types';

export interface IDriverOnlineStatusService {
  get(driverId: string): Promise<DriverOnlineStatusResponse>;
  update(driverId: string, dto: UpdateOnlineStatusDto): Promise<DriverOnlineStatusResponse>;
}

export class DriverOnlineStatusService implements IDriverOnlineStatusService {
  constructor(private readonly repository: IDriverOnlineStatusRepository) {}

  async get(driverId: string): Promise<DriverOnlineStatusResponse> {
    const driver = await this.requireDriver(driverId);
    return { isOnline: driver.isOnline };
  }

  async update(driverId: string, dto: UpdateOnlineStatusDto): Promise<DriverOnlineStatusResponse> {
    if (dto.isOnline) {
      const driver = await this.requireDriver(driverId);
      this.assertCanGoOnline(driver.status);
    } else {
      await this.assertCanGoOffline(driverId);
    }

    return this.repository.updateOnlineStatus(driverId, dto.isOnline);
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private assertCanGoOnline(status: string): void {
    if (status === 'SUSPENDED') {
      throw new AccountSuspendedError(
        'Your account is suspended. Please contact support before going online.',
      );
    }
    if (status !== 'ACTIVE') {
      throw new BadRequestError(
        'Your account must be fully approved before you can go online.',
      );
    }
  }

  private async assertCanGoOffline(driverId: string): Promise<void> {
    const driver = await this.repository.findOfflineGuard(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    if (driver.hasOngoingTrip) {
      throw new ConflictError(
        'You have an ongoing trip. Finish or close it before going offline.',
      );
    }
  }
}
