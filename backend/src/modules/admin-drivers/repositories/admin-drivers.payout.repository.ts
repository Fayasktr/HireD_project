import { Prisma, PrismaClient } from '@prisma/client';
import {
  postDriverPayout,
  postTripEarning,
} from '@modules/financial-ledger/repositories/ledger-posting.repository';
import {
  CreatePayoutBatchPersistenceInput,
  CreatePayoutBatchResult,
  DriverPayoutBatchWithRelations,
  PendingCreditedTripDto,
} from '../types/admin-drivers.types';
import { ConflictError } from '@shared/errors/app.error';
import { driverNameSelect, mapPayoutBatchRecord } from './admin-drivers.repository.mapper';

// driver wallet settlement and payout batch repository helpers
const payableEarnings: Prisma.TripCommercialWhereInput = {
  walletCreditAmount: { gt: 0 },
  payoutBatchId: null,
  OR: [
    { payoutStatus: 'CREDITED', payoutCreditedAt: { not: null } },
    {
      trip: { driver: { driverType: { not: 'OUTSOURCED' } } },
      OR: [{ payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN'] } }, { payoutStatus: null }],
    },
  ],
};

function heldMonthTripFilter(hold: { driverId: string; month: string }): Prisma.TripWhereInput {
  const start = new Date(`${hold.month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { driverId: hold.driverId, execution: { completedAt: { gte: start, lt: end } } };
}

export class AdminDriversPayoutRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findPayoutBatchByIdempotencyKey(
    key: string
  ): Promise<DriverPayoutBatchWithRelations | null> {
    const record = await this.db.driverPayoutBatch.findUnique({
      where: { idempotencyKey: key },
      include: {
        items: {
          include: {
            driver: { select: driverNameSelect },
          },
        },
        tripCommercials: {
          select: {
            tripId: true,
            walletCreditAmount: true,
            trip: {
              select: {
                id: true,
                code: true,
                driverId: true,
              },
            },
          },
        },
      },
    });

    if (!record) return null;
    return mapPayoutBatchRecord(record);
  }

  public async verifyDriversExist(driverIds: string[]): Promise<string[]> {
    if (!driverIds || driverIds.length === 0) {
      return [];
    }

    const records = await this.db.driver.findMany({
      where: { id: { in: driverIds } },
      select: { id: true },
    });

    return records.map((r: { id: string }) => r.id);
  }

  public async findPendingCreditedTrips(
    driverIds?: string[]
  ): Promise<PendingCreditedTripDto[]> {
    const whereClause: any = {
      OR: [
        { isBackdated: false },
        { isBackdated: true, backdatedApprovedById: { not: null } },
      ],
      commercial: payableEarnings,
    };

    if (driverIds && driverIds.length > 0) {
      whereClause.driverId = { in: driverIds };
    }

    const holds = await this.prisma.driverMonthlyPayout.findMany({ where: { onHold: true } });
    if (holds.length) {
      whereClause.NOT = holds.map(heldMonthTripFilter);
    }

    const records = await this.db.trip.findMany({
      where: whereClause,
      select: {
        id: true,
        code: true,
        driverId: true,
        commercial: { select: { walletCreditAmount: true } },
        driver: { select: driverNameSelect },
      },
      orderBy: { createdAt: 'asc' },
    });

    return records.map((r: any) => ({
      id: r.id,
      code: r.code,
      driverId: r.driverId,
      driverCode: r.driver?.driverCode,
      driverFullName: r.driver?.user?.fullName,
      walletCreditAmount: Number(r.commercial?.walletCreditAmount ?? 0),
    }));
  }

  public async createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput,
    findByIdempotencyKey: (key: string) => Promise<DriverPayoutBatchWithRelations | null>
  ): Promise<CreatePayoutBatchResult> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const earnings = await tx.tripCommercial.findMany({
            where: {
              tripId: { in: input.tripIds },
              ...payableEarnings,
            },
            select: {
              tripId: true,
              walletCreditAmount: true,
              trip: { select: { driverId: true } },
            },
          });

          const heldPeriods = await tx.driverMonthlyPayout.findMany({
            where: { onHold: true, driver: { trips: { some: { id: { in: input.tripIds } } } } },
            select: { month: true, driverId: true },
          });
          for (let offset = 0; offset < heldPeriods.length; offset += 100) {
            const heldTrip = await tx.trip.findFirst({
              where: {
                id: { in: input.tripIds },
                OR: heldPeriods.slice(offset, offset + 100).map(heldMonthTripFilter),
              },
              select: { id: true },
            });
            if (heldTrip) throw new ConflictError('Payout includes a month that is on hold');
          }

          const totals = new Map<string, { amount: Prisma.Decimal; count: number }>();
          for (const earning of earnings) {
            const total = totals.get(earning.trip.driverId) ?? {
              amount: new Prisma.Decimal(0),
              count: 0,
            };
            total.amount = total.amount.plus(earning.walletCreditAmount!);
            total.count += 1;
            totals.set(earning.trip.driverId, total);
          }

          const totalAmount = [...totals.values()].reduce(
            (sum, total) => sum.plus(total.amount),
            new Prisma.Decimal(0)
          );
          if (
            earnings.length === 0 ||
            earnings.length !== input.tripIds.length ||
            input.tripsCount !== earnings.length ||
            input.driversCount !== totals.size ||
            input.items.length !== totals.size ||
            new Set(input.items.map((item) => item.driverId)).size !== totals.size ||
            !totalAmount.equals(input.totalAmount.toString()) ||
            input.items.some((item) => {
              const total = totals.get(item.driverId);
              return (
                !total ||
                total.count !== item.tripsCount ||
                !total.amount.equals(item.amount.toString())
              );
            })
          ) {
            throw new ConflictError(
              'Driver earnings changed before settlement. Refresh and try again.'
            );
          }

          for (const earning of earnings) {
            await postTripEarning(
              tx,
              { id: earning.tripId, driverId: earning.trip.driverId },
              earning.walletCreditAmount!
            );
          }

          const batch = await tx.driverPayoutBatch.create({
            data: {
              batchNumber: input.batchNumber,
              settledByAdminId: input.settledByAdminId,
              totalAmount: input.totalAmount,
              tripsCount: input.tripsCount,
              driversCount: input.driversCount,
              idempotencyKey: input.idempotencyKey,
              notes: input.notes,
              settledAt: new Date(),
            },
          });

          await tx.driverPayoutBatchItem.createMany({
            data: input.items.map((item) => ({
              payoutBatchId: batch.id,
              driverId: item.driverId,
              amount: item.amount,
              tripsCount: item.tripsCount,
            })),
          });

          for (const item of input.items) {
            await postDriverPayout(tx, {
              batchId: batch.id,
              driverId: item.driverId,
              amount: item.amount.toString(),
              adminId: input.settledByAdminId,
            });
          }

          const settledAt = new Date();
          const claimed = await tx.tripCommercial.updateMany({
            where: {
              tripId: { in: input.tripIds },
              payoutBatchId: null,
            },
            data: {
              payoutStatus: 'SETTLED',
              settledPayoutAt: settledAt,
              payoutBatchId: batch.id,
            },
          });

          if (claimed.count !== input.tripIds.length) {
            throw new ConflictError(
              'Driver earnings were already settled. Refresh and try again.'
            );
          }

          const fullBatch = await tx.driverPayoutBatch.findUnique({
            where: { id: batch.id },
            include: {
              items: {
                include: {
                  driver: { select: driverNameSelect },
                },
              },
              tripCommercials: {
                select: {
                  tripId: true,
                  walletCreditAmount: true,
                  trip: {
                    select: {
                      id: true,
                      code: true,
                      driverId: true,
                    },
                  },
                },
              },
            },
          });

          return { batch: mapPayoutBatchRecord(fullBatch), created: true };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        const existing = await findByIdempotencyKey(input.idempotencyKey);
        if (existing) return { batch: existing, created: false };
        throw new ConflictError(
          'Payout settlement conflicted with another request. Refresh and try again.'
        );
      }
      throw error;
    }
  }
}
