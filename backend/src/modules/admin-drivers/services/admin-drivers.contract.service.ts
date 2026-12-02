import { DriverType } from '@prisma/client';
import { ForbiddenError, NotFoundError } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';
import {
  DriverContractActor,
  UpdateDriverContractDto,
  UpdateDriverContractResponseDto,
} from '../types/admin-drivers.contract.types.js';
import { IAdminDriversRepository } from '../types/admin-drivers.types.js';

function normalizeDecimalString(value: string): string {
  return Number(value).toFixed(2);
}

// update driver contract type and salary config
export async function executeUpdateDriverContract(
  repository: IAdminDriversRepository,
  actor: DriverContractActor,
  driverId: string,
  dto: UpdateDriverContractDto
): Promise<UpdateDriverContractResponseDto> {
  const existing = await repository.findDriverContract(driverId);
  if (!existing) {
    throw new NotFoundError('Driver', driverId);
  }

  const isSuperAdmin = actor.role === 'SUPER_ADMIN';
  const actorRegions = new Set(Array.isArray(actor.regionIds) ? actor.regionIds : []);

  if (!isSuperAdmin) {
    if (actorRegions.size === 0) {
      throw new ForbiddenError('You do not have assigned regions to manage this driver.');
    }
    const driverRegions =
      existing.assignedRegions.length > 0
        ? existing.assignedRegions
        : existing.regionId
          ? [existing.regionId]
          : [];
    if (driverRegions.length > 0 && !driverRegions.some((rId) => actorRegions.has(rId))) {
      throw new ForbiddenError('You do not have access to this driver region.');
    }
  }

  const nextMonthlySalary =
    dto.driverType === DriverType.SALARIED
      ? normalizeDecimalString(dto.monthlySalary!)
      : null;

  const nextSalaryPayoutPercent =
    dto.salaryPayoutPercent !== undefined
      ? normalizeDecimalString(dto.salaryPayoutPercent)
      : existing.salaryPayoutPercent;

  const updated = await repository.updateDriverContract(driverId, {
    driverType: dto.driverType,
    monthlySalary: nextMonthlySalary,
    salaryPayoutPercent: nextSalaryPayoutPercent,
  });

  logger.info(
    {
      audit: true,
      event: 'DRIVER_CONTRACT_UPDATED',
      driverId,
      actorId: actor.userId,
      driverType: updated.driverType,
    },
    'Driver contract configuration updated'
  );

  return {
    id: updated.driverId,
    driverType: updated.driverType,
    monthlySalary: updated.monthlySalary,
    salaryPayoutPercent: updated.salaryPayoutPercent,
    regionId: updated.regionId,
    assignedRegions: updated.assignedRegions,
    updatedAt: updated.updatedAt,
  };
}
