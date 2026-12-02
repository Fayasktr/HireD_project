import { creditEligibleOutsourcedShare, lockOutsourcedTrip } from '@/shared/payout/outsourced-share.repository.js';
import { Prisma, PrismaClient, TripOdometerVerification, TripPayoutStatus } from '@prisma/client';
import { estimateClientCharge } from '@/shared/credit/revolving-credit.helper.js';
import { calculateChartPayout } from '@/shared/payout/driver-chart-payout.calculator.js';
import { postTripEarning } from '@/modules/financial-ledger/repositories/ledger-posting.repository.js';
import { ConflictError } from '@/shared/errors/app.error.js';
import { DiscrepancyQueryDto } from '../types/trip-odometer.types.js';

export interface ITripOdometerRepository {
  findVerificationByTripId(tripId: string): Promise<TripOdometerVerification | null>;
  findTripById(tripId: string): Promise<{
    id: string;
    code?: string;
    driverId: string;
    status: string;
    pickupRegionId?: string | null;
    gpsSignalPoor?: boolean;
  } | null>;
  findRelevantAdminAndAccountsUserIds?(regionId: string | null): Promise<string[]>;
  upsertStartOdometer(
    tripId: string,
    readingKm: number,
    photoKey: string
  ): Promise<TripOdometerVerification>;
  updateEndOdometer(
    tripId: string,
    params: {
      endReadingKm: number;
      photoKey: string;
      odometerDistanceKm: number;
      gpsDistanceKm?: number;
      discrepancyPercent?: number;
      isDiscrepancyHeld: boolean;
    }
  ): Promise<TripOdometerVerification>;
  saveDriverExplanation(tripId: string, explanation: string): Promise<TripOdometerVerification>;
  listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (TripOdometerVerification & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
  }>;
  resolveDiscrepancy(
    tripId: string,
    params: {
      resolvedById: string;
      resolutionNote: string;
      resolvedAt: Date;
      adjustedDistanceKm?: number;
      originalDistanceKm?: number | null;
    }
  ): Promise<TripOdometerVerification>;
  updateTripCommercialPayoutStatus(tripId: string, status: TripPayoutStatus): Promise<void>;
}

export class TripOdometerRepository implements ITripOdometerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findVerificationByTripId(tripId: string): Promise<TripOdometerVerification | null> {
    return this.prisma.tripOdometerVerification.findUnique({
      where: { tripId },
    });
  }

  async findTripById(
    tripId: string
  ): Promise<{
    id: string;
    code?: string;
    driverId: string;
    status: string;
    pickupRegionId?: string | null;
    gpsSignalPoor?: boolean;
  } | null> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        code: true,
        driverId: true,
        status: true,
        pickupRegionId: true,
        execution: { select: { gpsSignalPoor: true } },
      },
    });
    if (!trip) return null;
    return {
      id: trip.id,
      code: trip.code,
      driverId: trip.driverId,
      status: trip.status,
      pickupRegionId: trip.pickupRegionId ?? null,
      gpsSignalPoor: trip.execution?.gpsSignalPoor ?? false,
    };
  }

  async findRelevantAdminAndAccountsUserIds(regionId: string | null): Promise<string[]> {
    const admins = await this.prisma.admin.findMany({
      where: {
        role: { in: ['ADMIN', 'ACCOUNTS'] },
        user: { status: 'ACTIVE' },
        ...(regionId ? { regions: { some: { regionId } } } : {}),
      },
      select: { userId: true },
    });
    return admins.map((a) => a.userId);
  }

  async upsertStartOdometer(
    tripId: string,
    readingKm: number,
    photoKey: string
  ): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.upsert({
      where: { tripId },
      create: {
        tripId,
        startOdometerReading: new Prisma.Decimal(readingKm),
        startOdometerPhotoKey: photoKey,
      },
      update: {
        startOdometerReading: new Prisma.Decimal(readingKm),
        startOdometerPhotoKey: photoKey,
      },
    });
  }

  async updateEndOdometer(
    tripId: string,
    params: {
      endReadingKm: number;
      photoKey: string;
      odometerDistanceKm: number;
      gpsDistanceKm?: number;
      discrepancyPercent?: number;
      isDiscrepancyHeld: boolean;
    }
  ): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.update({
      where: { tripId },
      data: {
        endOdometerReading: new Prisma.Decimal(params.endReadingKm),
        endOdometerPhotoKey: params.photoKey,
        odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
        gpsDistanceKm: params.gpsDistanceKm !== undefined ? new Prisma.Decimal(params.gpsDistanceKm) : null,
        discrepancyPercent:
          params.discrepancyPercent !== undefined ? new Prisma.Decimal(params.discrepancyPercent) : null,
        isDiscrepancyHeld: params.isDiscrepancyHeld,
      },
    });
  }

  async saveDriverExplanation(tripId: string, explanation: string): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.update({
      where: { tripId },
      data: {
        driverExplanation: explanation,
      },
    });
  }

  async listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (TripOdometerVerification & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.TripOdometerVerificationWhereInput = {
      ...(query.regionIds ? { trip: { pickupRegionId: { in: query.regionIds } } } : {}),
      ...(query.isDiscrepancyHeld !== undefined
        ? { isDiscrepancyHeld: query.isDiscrepancyHeld }
        : { isDiscrepancyHeld: true }),
    };

    const [items, total] = await Promise.all([
      this.prisma.tripOdometerVerification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          trip: {
            select: {
              id: true,
              code: true,
              company: true,
              driver: {
                select: {
                  id: true,
                  driverCode: true,
                  user: { select: { fullName: true, phone: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.tripOdometerVerification.count({ where }),
    ]);

    return { items, total };
  }

  async resolveDiscrepancy(
    tripId: string,
    params: {
      resolvedById: string;
      resolutionNote: string;
      resolvedAt: Date;
      adjustedDistanceKm?: number;
      originalDistanceKm?: number | null;
    }
  ): Promise<TripOdometerVerification> {
    return this.prisma.$transaction(async (tx) => {
      await lockOutsourcedTrip(tx, tripId);
      const payout = await tx.trip.findUnique({
        where: { id: tripId },
        select: {
          driverId: true,
          driver: { select: { driverType: true } },
          commercial: { select: { payoutBatchId: true, payoutCreditedAt: true } },
          odometerVerification: { select: { isDiscrepancyHeld: true } },
        },
      });
      if (!payout?.odometerVerification?.isDiscrepancyHeld ||
          payout.commercial?.payoutBatchId || payout.commercial?.payoutCreditedAt) {
        throw new ConflictError('Trip has no unresolved odometer hold eligible for review');
      }
      const updated = await tx.tripOdometerVerification.update({
        where: { tripId },
        data: {
          isDiscrepancyHeld: false,
          resolvedById: params.resolvedById,
          resolutionNote: params.resolutionNote,
          resolvedAt: params.resolvedAt,
          ...(params.adjustedDistanceKm !== undefined
            ? { odometerDistanceKm: new Prisma.Decimal(params.adjustedDistanceKm) }
            : {}),
        },
      });

      if (params.adjustedDistanceKm !== undefined) {
        const trip = await tx.trip.findUnique({
          where: { id: tripId },
          select: {
            id: true,
            editAuditLog: true,
            driver: { select: { driverType: true, salaryPayoutPercent: true } },
            execution: { select: { startedAt: true, completedAt: true } },
            payoutSnapshot: true,
            commercial: true,
            order: { select: { companyId: true } },
          },
        });

        if (trip) {
          // preserve original vs adjusted odometer distance in editAuditLog
          const existingLog = Array.isArray(trip.editAuditLog) ? trip.editAuditLog : [];
          const auditEntry = {
            type: 'ODOMETER_ADJUSTMENT',
            originalDistanceKm: params.originalDistanceKm ?? null,
            adjustedDistanceKm: params.adjustedDistanceKm,
            editorAdminId: params.resolvedById,
            timestamp: params.resolvedAt.toISOString(),
            resolutionNotes: params.resolutionNote,
          };
          await tx.trip.update({
            where: { id: tripId },
            data: {
              editAuditLog: [...existingLog, auditEntry] as unknown as Prisma.InputJsonValue,
            },
          });

          // re-price client amount from adjusted distance
          if (trip.order?.companyId && (tx as any).clientPriceChart?.findFirst) {
            const charge = await estimateClientCharge(tx, trip.order.companyId, params.adjustedDistanceKm);
            if (charge > 0) {
              await tx.tripCommercial.updateMany({
                where: { tripId },
                data: { tripAmount: new Prisma.Decimal(charge) },
              });
            }
          }

          // recalculate driver payout snapshot and commercial walletCreditAmount
          const driverType = trip.driver?.driverType ?? 'COMMISSION';
          if (driverType === 'COMMISSION' || driverType === 'SALARIED') {
            const chart = await tx.driverPayoutChart.findFirst({
              where: { isActive: true },
              orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
              include: { bands: true },
            });
            const calc = chart
              ? calculateChartPayout({
                  driverType,
                  distanceKm: params.adjustedDistanceKm,
                  startedAt: trip.execution?.startedAt ?? trip.execution?.completedAt ?? params.resolvedAt,
                  bands: chart.bands,
                  salaryPayoutPercent: trip.driver?.salaryPayoutPercent ?? null,
                })
              : null;

            if (calc) {
              await tx.tripPayoutSnapshot.upsert({
                where: { tripId },
                update: {
                  distanceKm: new Prisma.Decimal(params.adjustedDistanceKm),
                  baseRate: calc.baseRate,
                  applicablePercent: calc.applicablePercent,
                  isAfterEightPm: calc.isAfterEightPm,
                  calculatedAmount: calc.calculatedAmount,
                  isHeldForReview: false,
                  holdReason: null,
                  releasedById: params.resolvedById,
                  releasedAt: params.resolvedAt,
                },
                create: {
                  tripId,
                  driverType,
                  distanceKm: new Prisma.Decimal(params.adjustedDistanceKm),
                  baseRate: calc.baseRate,
                  applicablePercent: calc.applicablePercent,
                  isAfterEightPm: calc.isAfterEightPm,
                  calculatedAmount: calc.calculatedAmount,
                  isHeldForReview: false,
                  holdReason: null,
                  releasedById: params.resolvedById,
                  releasedAt: params.resolvedAt,
                },
              });

              await tx.tripCommercial.updateMany({
                where: { tripId },
                data: {
                  walletCreditAmount: calc.calculatedAmount,
                },
              });
            }
          } else if (trip.payoutSnapshot) {
            await tx.tripPayoutSnapshot.update({
              where: { tripId },
              data: {
                distanceKm: new Prisma.Decimal(params.adjustedDistanceKm),
              },
            });
          }
        }
      }

      if (payout.driver.driverType === 'OUTSOURCED') {
        await creditEligibleOutsourcedShare(tx, tripId, params.resolvedAt);
      } else {
        const commercial = await tx.tripCommercial.findUnique({
          where: { tripId },
          select: { walletCreditAmount: true },
        });
        const amount = commercial?.walletCreditAmount;
        const hasCredit = amount?.greaterThan(0) ?? false;
        const released = await tx.tripCommercial.updateMany({
          where: {
            tripId,
            payoutBatchId: null,
            payoutCreditedAt: null,
            trip: { status: 'CLOSED', OR: [{ isBackdated: false }, { backdatedApprovedById: { not: null } }] },
            OR: [{ payoutHoldStatus: 'PENDING_REVIEW' }, { payoutStatus: 'HELD_FOR_REVIEW' }],
          },
          data: {
            payoutHoldStatus: 'APPROVED',
            payoutStatus: hasCredit ? 'CREDITED' : 'NONE',
            payoutCreditedAt: hasCredit ? params.resolvedAt : null,
          },
        });
        if (released.count === 1) {
          if (amount && hasCredit) {
            await postTripEarning(tx, { id: tripId, driverId: payout.driverId }, amount, params.resolvedAt);
          }
          await tx.tripPayoutSnapshot.updateMany({
            where: { tripId, isHeldForReview: true },
            data: {
              isHeldForReview: false,
              holdReason: null,
              releasedById: params.resolvedById,
              releasedAt: params.resolvedAt,
            },
          });
        }
      }
      return updated;
    });
  }

  async updateTripCommercialPayoutStatus(tripId: string, status: TripPayoutStatus): Promise<void> {
    await this.prisma.tripCommercial.updateMany({
      where: { tripId, trip: { driver: { driverType: { not: 'OUTSOURCED' } } } },
      data: {
        payoutStatus: status,
      },
    });
  }
}
