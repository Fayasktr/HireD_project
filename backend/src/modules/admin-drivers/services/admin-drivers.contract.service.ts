import { DriverType } from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  DriverContractActor,
  UpdateDriverContractDto,
  UpdateDriverContractResponseDto,
} from '../types/admin-drivers.contract.types.js';
import { IAdminDriversRepository } from '../types/admin-drivers.types.js';

function normalizeDecimalString(value: string): string {
  return Number(value).toFixed(2);
}

// update driver contract type, salary config, and region assignments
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
    if (existing.regionId && !actorRegions.has(existing.regionId)) {
      throw new ForbiddenError('You do not have access to this driver region.');
    }
  }

  const nextRegionId = dto.regionId !== undefined ? dto.regionId : existing.regionId;
  const baseAssigned =
    dto.assignedRegions !== undefined ? [...dto.assignedRegions] : [...existing.assignedRegions];

  if (nextRegionId && !baseAssigned.includes(nextRegionId)) {
    baseAssigned.unshift(nextRegionId);
  }
  const uniqueRegions = Array.from(new Set(baseAssigned));

  if (!isSuperAdmin) {
    for (const rId of uniqueRegions) {
      if (!actorRegions.has(rId)) {
        throw new ForbiddenError(`You do not have access to assign region ${rId}.`);
      }
    }
  }

  if (uniqueRegions.length > 0) {
    const activeIds = await repository.findActiveRegionIds(uniqueRegions);
    const activeSet = new Set(activeIds);
    const invalidIds = uniqueRegions.filter((id) => !activeSet.has(id));
    if (invalidIds.length > 0) {
      throw new BadRequestError(`Invalid or inactive region ID(s): ${invalidIds.join(', ')}`);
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
    regionId: nextRegionId,
    assignedRegions: uniqueRegions,
  });

  logger.info(
    {
      audit: true,
      event: 'DRIVER_CONTRACT_UPDATED',
      driverId,
      actorId: actor.userId,
      driverType: updated.driverType,
      regionCount: updated.assignedRegions.length,
    },
    'Driver contract and region assignment updated'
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
