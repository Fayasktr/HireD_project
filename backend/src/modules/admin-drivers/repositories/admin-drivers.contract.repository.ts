import { DriverType, PrismaClient } from '@prisma/client';
import {
  DriverContractRecord,
  UpdateDriverContractPersistenceInput,
} from '../types/admin-drivers.contract.types.js';

function formatDecimal(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object' && value !== null && typeof (value as any).toFixed === 'function') {
    return (value as any).toFixed(2);
  }
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(2) : String(value);
}

// get current IST YYYY-MM key
function currentIstMonth(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  return `${year}-${month}`;
}

// driver contract and multi-region persistence helpers
export class AdminDriversContractRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findDriverContract(driverId: string): Promise<DriverContractRecord | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverType: true,
        monthlySalary: true,
        salaryPayoutPercent: true,
        regionId: true,
        updatedAt: true,
        assignedRegions: {
          select: { regionId: true },
          orderBy: { assignedAt: 'asc' },
        },
      },
    });

    if (!record) return null;

    const assignedRegions: string[] = (record.assignedRegions || []).map(
      (r: { regionId: string }) => r.regionId
    );
    if (record.regionId && !assignedRegions.includes(record.regionId)) {
      assignedRegions.unshift(record.regionId);
    }

    return {
      driverId: record.id,
      driverType: (record.driverType ?? DriverType.COMMISSION) as DriverType,
      monthlySalary: formatDecimal(record.monthlySalary),
      salaryPayoutPercent: formatDecimal(record.salaryPayoutPercent) ?? '25.00',
      regionId: record.regionId ?? null,
      assignedRegions,
      updatedAt: record.updatedAt,
    };
  }

  public async findActiveRegionIds(regionIds: string[]): Promise<string[]> {
    if (regionIds.length === 0) return [];
    const rows = await this.db.region.findMany({
      where: { id: { in: regionIds }, isActive: true },
      select: { id: true },
    });
    return rows.map((row: { id: string }) => row.id);
  }

  public async updateDriverContract(
    driverId: string,
    input: UpdateDriverContractPersistenceInput
  ): Promise<DriverContractRecord> {
    const updated = await this.db.driver.update({
      where: { id: driverId },
      data: {
        driverType: input.driverType,
        monthlySalary: input.monthlySalary,
        salaryPayoutPercent: input.salaryPayoutPercent,
      },
      select: {
        id: true,
        driverType: true,
        monthlySalary: true,
        salaryPayoutPercent: true,
        regionId: true,
        updatedAt: true,
        assignedRegions: {
          select: { regionId: true },
          orderBy: { assignedAt: 'asc' },
        },
      },
    });

    // sync current month unpaid salary accrual
    const month = currentIstMonth();
    if (this.db.driverSalaryAccrual) {
      if (input.driverType === DriverType.SALARIED && input.monthlySalary !== null) {
        await this.db.driverSalaryAccrual.updateMany({
          where: { driverId, month, status: { not: 'PAID' } },
          data: { amount: input.monthlySalary },
        });
      } else if (input.driverType !== DriverType.SALARIED) {
        await this.db.driverSalaryAccrual.deleteMany({
          where: { driverId, month, status: { not: 'PAID' } },
        });
      }
    }

    const assignedRegions: string[] = (updated.assignedRegions || []).map(
      (r: { regionId: string }) => r.regionId
    );
    if (updated.regionId && !assignedRegions.includes(updated.regionId)) {
      assignedRegions.unshift(updated.regionId);
    }

    return {
      driverId: updated.id,
      driverType: updated.driverType as DriverType,
      monthlySalary: formatDecimal(updated.monthlySalary),
      salaryPayoutPercent: formatDecimal(updated.salaryPayoutPercent) ?? '25.00',
      regionId: updated.regionId ?? null,
      assignedRegions,
      updatedAt: updated.updatedAt,
    };
  }
}
