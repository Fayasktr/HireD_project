import { NotFoundError } from '@/shared/errors/app.error.js';
import type { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import type { DriverConcern } from '../types/driver-trips.types.js';

export class DriverConcernService {
  constructor(private readonly repository: IDriverTripsRepository) {}

  async getConcern(driverId: string, concernId: string): Promise<DriverConcern> {
    const concern = await this.repository.findDriverConcernById(concernId, driverId);
    if (!concern) throw new NotFoundError('Concern', concernId);
    return concern;
  }
}
