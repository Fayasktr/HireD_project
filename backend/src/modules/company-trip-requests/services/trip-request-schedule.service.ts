import { Prisma } from '@prisma/client';
import { BadRequestError, VehicleAlreadyRequestedError } from '../../../shared/errors/app.error.js';
import { parseLocalSchedule } from '../../../shared/utils/schedule-date.util.js';
import { ICompanyTripRequestsRepository } from '../repositories/company-trip-requests.repository.js';

export interface ITripRequestSchedule {
  parse(date: string, time: string): Date;
  ensureVehicleIsAvailable(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeRequestId?: string,
    tx?: Prisma.TransactionClient
  ): Promise<void>;
}

/** Owns trip-request scheduling rules independently of the request use case. */
export class TripRequestScheduleService implements ITripRequestSchedule {
  constructor(private readonly repository: ICompanyTripRequestsRepository) {}

  public parse(date: string, time: string): Date {
    const scheduledAt = parseLocalSchedule(date, time);

    if (!scheduledAt) {
      throw new BadRequestError('Invalid date or time provided');
    }

    return scheduledAt;
  }

  public async ensureVehicleIsAvailable(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeRequestId?: string,
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    const existingRequest = await this.repository.findActiveByVehicleAndSchedule(
      companyId,
      vehicleId,
      scheduledAt,
      excludeRequestId,
      tx
    );

    if (existingRequest) {
      throw new VehicleAlreadyRequestedError();
    }
  }
}
