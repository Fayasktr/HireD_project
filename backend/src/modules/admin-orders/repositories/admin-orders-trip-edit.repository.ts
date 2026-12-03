import { ConflictError } from '@shared/errors/app.error';
import { estimateTransit } from '@shared/utils/distance.util';
import { lockOutsourcedTrip } from '@shared/payout/outsourced-share.repository';
import { assertDriverTripSchedule } from '@shared/repositories/driver-trip-schedule.repository';
import { Prisma, PrismaClient } from '@prisma/client';
import { adjustCompanyCreditDelta } from '@shared/credit/revolving-credit.helper';
import {
  EditPreStartTripDto,
  EditTripAmountResultDto,
  PreStartTripRecord,
  TripAmountRecord,
  TripEditAuditEntry,
} from '../types/admin-orders.dispatch.types';

function mapPreStartTripRecord(
  row: {
    id: string;
    code: string;
    status: string;
    entityType: 'B2B' | 'B2C';
    otpRequired: boolean;
    driverId: string;
    scheduledAt: Date;
    notes: string | null;
    company: string;
    pickupRegionId: string | null;
    order: { id: string; companyId: string | null } | null;
    route: {
      vehicleNeeded: string;
      pickupAddress: string;
      pickupLatitude: Prisma.Decimal;
      pickupLongitude: Prisma.Decimal;
      dropAddress: string;
      destinationLatitude: Prisma.Decimal;
      destinationLongitude: Prisma.Decimal;
    } | null;
    contact: { contactName: string; contactPhone: string } | null;
    b2cDetail: {
      customerName: string;
      customerPhone: string;
      customerEmail: string | null;
      extraContactPhone: string | null;
    } | null;
  },
  auditLog: TripEditAuditEntry[],
): PreStartTripRecord {
  return {
    id: row.id,
    code: row.code,
    status: row.status,
    entityType: row.entityType,
    otpRequired: row.otpRequired,
    driverId: row.driverId,
    scheduledAt: row.scheduledAt,
    notes: row.notes,
    company: row.company,
    companyId: row.order?.companyId ?? null,
    orderId: row.order?.id ?? null,
    pickupRegionId: row.pickupRegionId ?? null,
    editAuditLog: auditLog,
    route: row.route
      ? {
          vehicleNeeded: row.route.vehicleNeeded,
          pickupAddress: row.route.pickupAddress,
          pickupLatitude: Number(row.route.pickupLatitude),
          pickupLongitude: Number(row.route.pickupLongitude),
          dropAddress: row.route.dropAddress,
          destinationLatitude: Number(row.route.destinationLatitude),
          destinationLongitude: Number(row.route.destinationLongitude),
        }
      : null,
    contact: row.contact
      ? {
          contactName: row.contact.contactName,
          contactPhone: row.contact.contactPhone,
        }
      : null,
    b2cDetail: row.b2cDetail
      ? {
          customerName: row.b2cDetail.customerName,
          customerPhone: row.b2cDetail.customerPhone,
          customerEmail: row.b2cDetail.customerEmail ?? null,
          extraContactPhone: row.b2cDetail.extraContactPhone ?? null,
        }
      : null,
  };
}

export async function findPreStartTripById(
  prisma: PrismaClient,
  tripId: string,
): Promise<PreStartTripRecord | null> {
  const row = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      route: true,
      contact: true,
      b2cDetail: true,
      order: { select: { id: true, companyId: true } },
    },
  });
  if (!row) return null;

  const auditLog = Array.isArray(row.editAuditLog)
    ? (row.editAuditLog as unknown as TripEditAuditEntry[])
    : [];
  return mapPreStartTripRecord(row, auditLog);
}

export async function applyPreStartTripEdit(
  prisma: PrismaClient,
  tripId: string,
  dto: EditPreStartTripDto,
  updatedAuditLog: TripEditAuditEntry[],
  onBeforeCommit?: (tx: Prisma.TransactionClient, updated: PreStartTripRecord) => Promise<void>,
): Promise<PreStartTripRecord> {
  return prisma.$transaction(async (tx) => {
    if (dto.driverId !== undefined || dto.scheduledAt !== undefined) {
      await lockOutsourcedTrip(tx, tripId);
    }
    const existing = await tx.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: {
        company: true,
        driverId: true,
        scheduledAt: true,
        scheduledStartAt: true,
        scheduledEndAt: true,
        route: {
          select: {
            etaMinutes: true,
            pickupLatitude: true,
            pickupLongitude: true,
            destinationLatitude: true,
            destinationLongitude: true,
          },
        },
        updatedAt: true,
        contact: { select: { contactName: true, contactPhone: true } },
        b2cDetail: { select: { id: true } },
      },
    });

    const tripData: Prisma.TripUpdateInput = {
      editAuditLog: updatedAuditLog as unknown as Prisma.InputJsonValue,
    };
    const driverChanged = dto.driverId !== undefined && dto.driverId !== existing.driverId;
    const scheduleOffset = dto.scheduledAt ? dto.scheduledAt.getTime() - existing.scheduledAt.getTime() : 0;
    const scheduledStartAt = existing.scheduledStartAt
      ? new Date(existing.scheduledStartAt.getTime() + scheduleOffset)
      : null;
    const scheduledEndAt = existing.scheduledEndAt
      ? new Date(existing.scheduledEndAt.getTime() + scheduleOffset)
      : null;
    if (driverChanged || scheduleOffset !== 0) {
      await assertDriverTripSchedule(tx, dto.driverId ?? existing.driverId, {
        start: scheduledStartAt ?? dto.scheduledAt ?? existing.scheduledAt,
        end: scheduledEndAt,
        etaMinutes: existing.route?.etaMinutes,
      }, tripId);
    }
    if (driverChanged) tripData.driver = { connect: { id: dto.driverId } };
    if (dto.scheduledAt !== undefined) {
      tripData.scheduledAt = dto.scheduledAt;
      if (scheduledStartAt) tripData.scheduledStartAt = scheduledStartAt;
      if (scheduledEndAt) tripData.scheduledEndAt = scheduledEndAt;
      tripData.pickupDelayAlertedAt = null;
    }
    if (dto.notes !== undefined) tripData.notes = dto.notes;
    if (dto.company !== undefined) tripData.company = dto.company;
    if (dto.otpRequired !== undefined) tripData.otpRequired = dto.otpRequired;
    if (dto.tripAmount !== undefined) {
      tripData.commercial = {
        upsert: {
          create: { tripAmount: dto.tripAmount },
          update: { tripAmount: dto.tripAmount },
        },
      };
    }
    if (dto.customChecklistConfig !== undefined) {
      tripData.customChecklistConfig =
        dto.customChecklistConfig === null
          ? Prisma.DbNull
          : (dto.customChecklistConfig as Prisma.InputJsonValue);
    }
    if (dto.pickupRegionId !== undefined) {
      tripData.pickupRegion =
        dto.pickupRegionId === null ? { disconnect: true } : { connect: { id: dto.pickupRegionId } };
    }

    const routeData: Prisma.TripRouteUpdateInput = {};
    if (dto.vehicleNeeded !== undefined) routeData.vehicleNeeded = dto.vehicleNeeded;
    if (dto.pickupAddress !== undefined) routeData.pickupAddress = dto.pickupAddress;
    if (dto.pickupLatitude !== undefined) routeData.pickupLatitude = new Prisma.Decimal(dto.pickupLatitude);
    if (dto.pickupLongitude !== undefined) routeData.pickupLongitude = new Prisma.Decimal(dto.pickupLongitude);
    if (dto.dropAddress !== undefined) routeData.dropAddress = dto.dropAddress;
    if (dto.dropLatitude !== undefined) routeData.destinationLatitude = new Prisma.Decimal(dto.dropLatitude);
    if (dto.dropLongitude !== undefined) routeData.destinationLongitude = new Prisma.Decimal(dto.dropLongitude);

    const coordsChanged =
      dto.pickupLatitude !== undefined ||
      dto.pickupLongitude !== undefined ||
      dto.dropLatitude !== undefined ||
      dto.dropLongitude !== undefined;

    let recalculatedTransit: { distanceKm: number; etaMinutes: number } | null = null;
    if (coordsChanged && existing?.route) {
      const pLat =
        dto.pickupLatitude ??
        (existing.route.pickupLatitude != null ? Number(existing.route.pickupLatitude) : NaN);
      const pLng =
        dto.pickupLongitude ??
        (existing.route.pickupLongitude != null ? Number(existing.route.pickupLongitude) : NaN);
      const dLat =
        dto.dropLatitude ??
        (existing.route.destinationLatitude != null
          ? Number(existing.route.destinationLatitude)
          : NaN);
      const dLng =
        dto.dropLongitude ??
        (existing.route.destinationLongitude != null
          ? Number(existing.route.destinationLongitude)
          : NaN);
      if (
        Number.isFinite(pLat) &&
        Number.isFinite(pLng) &&
        Number.isFinite(dLat) &&
        Number.isFinite(dLng)
      ) {
        recalculatedTransit = estimateTransit(
          { latitude: pLat, longitude: pLng },
          { latitude: dLat, longitude: dLng },
        );
        routeData.distanceKm = new Prisma.Decimal(recalculatedTransit.distanceKm);
        routeData.etaMinutes = recalculatedTransit.etaMinutes;
      }
    }

    const hasContactChange = dto.contactName !== undefined || dto.contactPhone !== undefined;
    const nextContactName = dto.contactName ?? existing?.contact?.contactName ?? '';
    const nextContactPhone = dto.contactPhone ?? existing?.contact?.contactPhone ?? '';

    const b2cData: Prisma.B2CTripDetailUpdateInput = {};
    if (existing?.b2cDetail) {
      if (dto.contactName !== undefined) b2cData.customerName = dto.contactName;
      if (dto.contactPhone !== undefined) b2cData.customerPhone = dto.contactPhone;
      if (dto.customerEmail !== undefined) b2cData.customerEmail = dto.customerEmail;
      if (dto.extraContactPhone !== undefined) b2cData.extraContactPhone = dto.extraContactPhone;
    }

    const updated = await tx.trip.update({
      where: {
        id: tripId,
        updatedAt: existing?.updatedAt,
        status: { in: ['ASSIGNED', 'DRIVER_REACHED_PICKUP'] },
      },
      data: {
        ...tripData,
        ...(Object.keys(routeData).length > 0 ? { route: { update: routeData } } : {}),
        ...(hasContactChange
          ? {
              contact: {
                upsert: {
                  create: {
                    contactName: nextContactName,
                    contactPhone: nextContactPhone,
                    contactCompanyLabel: existing?.company ?? '',
                  },
                  update: {
                    ...(dto.contactName !== undefined ? { contactName: dto.contactName } : {}),
                    ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
                  },
                },
              },
            }
          : {}),
        ...(Object.keys(b2cData).length > 0 ? { b2cDetail: { update: b2cData } } : {}),
      },
      include: {
        route: true,
        contact: true,
        b2cDetail: true,
        order: { select: { id: true, companyId: true } },
      },
    });

    if (updated.order) {
      const orderRoute: Prisma.OrderRouteCreateWithoutOrderInput = {};
      if (dto.scheduledAt !== undefined) {
        orderRoute.scheduledAt = dto.scheduledAt;
        if (scheduledStartAt) orderRoute.scheduledStartAt = scheduledStartAt;
        if (scheduledEndAt) orderRoute.scheduledEndAt = scheduledEndAt;
      }
      if (dto.pickupAddress !== undefined) orderRoute.pickupAddress = dto.pickupAddress;
      if (dto.pickupLatitude !== undefined) orderRoute.pickupLatitude = dto.pickupLatitude;
      if (dto.pickupLongitude !== undefined) orderRoute.pickupLongitude = dto.pickupLongitude;
      if (dto.dropAddress !== undefined) orderRoute.dropAddress = dto.dropAddress;
      if (dto.dropLatitude !== undefined) orderRoute.dropLatitude = dto.dropLatitude;
      if (dto.dropLongitude !== undefined) orderRoute.dropLongitude = dto.dropLongitude;
      if (recalculatedTransit) {
        orderRoute.distanceKm = recalculatedTransit.distanceKm;
        orderRoute.etaMinutes = recalculatedTransit.etaMinutes;
      }

      const orderContact: Prisma.OrderContactCreateWithoutOrderInput = {};
      if (dto.contactName !== undefined) orderContact.contactName = dto.contactName;
      if (dto.contactPhone !== undefined) orderContact.contactPhone = dto.contactPhone;
      if (dto.customerEmail !== undefined) orderContact.contactEmail = dto.customerEmail;
      if (dto.extraContactPhone !== undefined) {
        orderContact.additionalPhones = dto.extraContactPhone ? [dto.extraContactPhone] : [];
      }

      const orderData: Prisma.OrderUpdateInput = {
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.otpRequired !== undefined ? { otpRequired: dto.otpRequired } : {}),
          ...(dto.tripAmount !== undefined
            ? {
                fare: {
                  upsert: {
                    create: { amount: dto.tripAmount, fareConfirmedAt: new Date() },
                    update: { amount: dto.tripAmount, fareConfirmedAt: new Date() },
                  },
                },
              }
            : {}),
          ...(dto.customChecklistConfig !== undefined
            ? {
                customChecklistConfig:
                  dto.customChecklistConfig === null
                    ? Prisma.DbNull
                    : (dto.customChecklistConfig as Prisma.InputJsonValue),
              }
            : {}),
          ...(dto.pickupRegionId !== undefined
            ? { pickupRegion: dto.pickupRegionId === null ? { disconnect: true } : { connect: { id: dto.pickupRegionId } } }
            : {}),
          ...(Object.keys(orderRoute).length ? { route: { upsert: { create: orderRoute, update: orderRoute } } } : {}),
          ...(dto.vehicleNeeded !== undefined
            ? { vehicleRequirement: { upsert: { create: { vehicleNeeded: dto.vehicleNeeded }, update: { vehicleNeeded: dto.vehicleNeeded } } } }
            : {}),
          ...(Object.keys(orderContact).length ? { contact: { upsert: { create: orderContact, update: orderContact } } } : {}),
      };
      if (Object.keys(orderData).length > 0) {
        await tx.order.update({ where: { id: updated.order.id }, data: orderData });
      }
    }

    const mapped = mapPreStartTripRecord(updated, updatedAuditLog);
    if (onBeforeCommit) {
      await onBeforeCommit(tx, mapped);
    }
    return mapped;
  }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new ConflictError('The trip changed before the edit could be saved. Refresh and try again.');
    }
    throw error;
  });
}

export async function findTripForAmountEdit(
  prisma: PrismaClient,
  tripId: string,
): Promise<TripAmountRecord | null> {
  const row = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      commercial: true,
      order: { select: { id: true, companyId: true } },
      b2cDetail: { select: { invoicedAt: true } },
      statementLineItems: {
        select: {
          statement: { select: { status: true } },
        },
      },
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    code: row.code,
    status: row.status,
    entityType: row.entityType,
    companyId: row.order?.companyId ?? null,
    pickupRegionId: row.pickupRegionId ?? null,
    isBilledInStatement: row.statementLineItems.some((li) => li.statement.status !== 'DRAFT'),
    isB2cInvoiced: Boolean(row.b2cDetail?.invoicedAt),
    editAuditLog: Array.isArray(row.editAuditLog)
      ? (row.editAuditLog as unknown as TripEditAuditEntry[])
      : [],
    commercial: row.commercial
      ? {
          tripAmount: Number(row.commercial.tripAmount ?? 0),
          driverSplitPercent: Number(row.commercial.driverSplitPercent ?? 0),
          companySplitPercent: Number(row.commercial.companySplitPercent ?? 0),
          walletCreditAmount: Number(row.commercial.walletCreditAmount ?? 0),
          companyShareAmount: Number(row.commercial.companyShareAmount ?? 0),
        }
      : null,
  };
}

export async function applyTripAmountEdit(
  prisma: PrismaClient,
  params: {
    tripId: string;
    code: string;
    status: string;
    companyId: string | null;
    previousAmount: number;
    newAmount: number;
    walletCreditAmount: number;
    reason: string;
    editorAdminId: string;
    auditLog: TripEditAuditEntry[];
    onBeforeCommit?: (tx: Prisma.TransactionClient) => Promise<void>;
  },
): Promise<EditTripAmountResultDto> {
  const editedAt = new Date().toISOString();
  const amountDec = new Prisma.Decimal(params.newAmount).toDecimalPlaces(2);
  const walletDec = new Prisma.Decimal(params.walletCreditAmount).toDecimalPlaces(2);
  const nextCompanyShareDec = Prisma.Decimal.max(new Prisma.Decimal(0), amountDec.minus(walletDec));

  return prisma.$transaction(async (tx) => {
    await tx.tripCommercial.upsert({
      where: { tripId: params.tripId },
      create: {
        tripId: params.tripId,
        tripAmount: amountDec,
        walletCreditAmount: walletDec,
        companyShareAmount: nextCompanyShareDec,
      },
      update: {
        tripAmount: amountDec,
        companyShareAmount: nextCompanyShareDec,
      },
    });

    await tx.trip.update({
      where: { id: params.tripId },
      data: {
        editAuditLog: params.auditLog as unknown as Prisma.InputJsonValue,
      },
    });

    if (params.companyId) {
      const deltaDec = amountDec.minus(new Prisma.Decimal(params.previousAmount).toDecimalPlaces(2));
      if (!deltaDec.isZero()) {
        if (params.status === 'CLOSED') {
          await adjustCompanyCreditDelta(tx, {
            companyId: params.companyId,
            delta: deltaDec,
            target: 'USED',
            referenceId: params.code,
            reason: `Trip amount edited: ${params.reason}`,
            actorAdminId: params.editorAdminId,
          });
        } else if (
          params.status !== 'CANCELLED' &&
          params.status !== 'FAILED' &&
          params.status !== 'MISSED'
        ) {
          await adjustCompanyCreditDelta(tx, {
            companyId: params.companyId,
            delta: deltaDec,
            target: 'RESERVED',
            referenceId: params.code,
            reason: `Trip amount edited: ${params.reason}`,
            actorAdminId: params.editorAdminId,
          });
        }
      }
    }

    if (params.onBeforeCommit) {
      await params.onBeforeCommit(tx);
    }

    return {
      id: params.tripId,
      code: params.code,
      previousAmount: params.previousAmount,
      tripAmount: amountDec.toNumber(),
      companyShareAmount: nextCompanyShareDec.toNumber(),
      walletCreditAmount: walletDec.toNumber(),
      reason: params.reason,
      editedByAdminId: params.editorAdminId,
      editedAt,
    };
  });
}
