import { DriverVerificationStage, PrismaClient } from '@prisma/client';
import { resolveVerificationStage } from '../policies/admin-drivers.verification-stage.policy.js';
import {
  AdminDriverAvailabilityDto,
  AdminDriverBankAccountRecord,
  AdminDriverDocumentEntity,
  AdminDriverEntity,
  CreateDriverPersistenceInput,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  REQUIRED_KYC_SLOTS,
  UpdateDriverBankVerificationPersistence,
} from '../types/admin-drivers.types.js';
import { DuplicateError, NotFoundError } from '@/shared/errors/app.error.js';
import {
  driverUserInclude,
  mapBankAccountRecord,
  mapToDriverDocumentEntity,
  mapToDriverEntity,
  resolveStoredEmail,
  toDriverCalendarDate,
  toVehicleTypes,
} from './admin-drivers.repository.mapper.js';

// registration, KYC slot, bank account, and availability repository helpers
export class AdminDriversKycRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findFirst({
      where: { user: { phone } },
      include: driverUserInclude,
    });
    return record ? mapToDriverEntity(record) : null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findFirst({
      where: { user: { email: email.toLowerCase().trim() } },
      include: driverUserInclude,
    });
    return record ? mapToDriverEntity(record) : null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { driverCode },
      include: driverUserInclude,
    });
    return record ? mapToDriverEntity(record) : null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    try {
      const record = await this.db.driver.create({
        data: {
          driverCode: data.driverCode,
          zone: data.zone,
          vehicleTypes: toVehicleTypes(data.vehicleType),
          status: data.status,
          user: {
            create: {
              fullName: data.fullName,
              email: resolveStoredEmail(data.email, data.phone),
              phone: data.phone,
              passwordHash: data.passwordHash,
              status: 'ACTIVE',
            },
          },
        },
        include: driverUserInclude,
      });

      return mapToDriverEntity(record);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : 'field';
        throw new DuplicateError('Driver', target, 'unique constraint violated');
      }
      throw error;
    }
  }

  public async findById(id: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { id },
      include: driverUserInclude,
    });
    return record ? mapToDriverEntity(record) : null;
  }

  public async findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]> {
    const records = await this.db.driverDocument.findMany({
      where: { driverId },
      orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
    });
    return records.map((r: any) => mapToDriverDocumentEntity(r));
  }

  public async findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null> {
    const record = await this.db.driverDocument.findUnique({
      where: {
        driverId_documentType_side: {
          driverId,
          documentType,
          side,
        },
      },
    });
    return record ? mapToDriverDocumentEntity(record) : null;
  }

  public async updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity> {
    const record = await this.db.driverDocument.update({
      where: {
        driverId_documentType_side: {
          driverId,
          documentType,
          side,
        },
      },
      data: {
        status,
        rejectionReason,
        reviewedAt,
      },
    });
    return mapToDriverDocumentEntity(record);
  }

  public async updateDriverStatus(
    driverId: string,
    status: DriverStatus
  ): Promise<AdminDriverEntity> {
    const record = await this.db.driver.update({
      where: { id: driverId },
      data: { status },
      include: driverUserInclude,
    });
    return mapToDriverEntity(record);
  }

  public async reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }> {
    return await this.prisma.$transaction(async (tx: any) => {
      const updatedRecord = await tx.driverDocument.update({
        where: {
          driverId_documentType_side: {
            driverId,
            documentType,
            side,
          },
        },
        data: {
          status,
          rejectionReason,
          reviewedAt,
        },
      });

      const [driverState, allDocs] = await Promise.all([
        tx.driver.findUnique({
          where: { id: driverId },
          select: { verificationStage: true },
        }),
        tx.driverDocument.findMany({
          where: { driverId },
          select: { documentType: true, side: true, status: true },
        }),
      ]);

      const approvedSlotKeys = new Set<string>();
      let hasRejection = status === DriverDocumentStatus.REJECTED;
      for (const doc of allDocs) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlotKeys.add(`${doc.documentType}_${doc.side}`);
        } else if (doc.status === DriverDocumentStatus.REJECTED) {
          hasRejection = true;
        }
      }
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlotKeys.has(`${slot.documentType}_${slot.side}`)
      );
      const currentStage = (driverState?.verificationStage ??
        DriverVerificationStage.SUBMITTED) as DriverVerificationStage;
      const nextStage = resolveVerificationStage({
        current: currentStage,
        isFullyCompliant,
        hasRejection,
        activated: promoteToActive,
      });

      let newDriverStatus: DriverStatus | undefined;
      if (promoteToActive) {
        const driverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.ACTIVE, verificationStage: nextStage },
        });
        newDriverStatus = driverRecord.status as DriverStatus;
      } else if (nextStage !== currentStage) {
        await tx.driver.update({
          where: { id: driverId },
          data: { verificationStage: nextStage },
        });
      }

      return {
        document: mapToDriverDocumentEntity(updatedRecord),
        updatedDriverStatus: newDriverStatus,
      };
    });
  }

  public async findBankAccountByDriverId(
    driverId: string
  ): Promise<AdminDriverBankAccountRecord | null> {
    const record = await this.db.driverBankAccount.findUnique({
      where: { driverId },
      select: {
        driverId: true,
        accountHolderName: true,
        accountNumber: true,
        ifscCode: true,
        verificationStatus: true,
        rejectedFields: true,
        rejectionReason: true,
        fieldRejectionReasons: true,
        reviewedAt: true,
        updatedAt: true,
      },
    });
    return record ? mapBankAccountRecord(record) : null;
  }

  public async updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord> {
    const record = await this.db.driverBankAccount.update({
      where: { driverId },
      data: {
        verificationStatus: data.verificationStatus,
        rejectedFields: data.rejectedFields,
        rejectionReason: data.rejectionReason,
        fieldRejectionReasons: data.fieldRejectionReasons,
        reviewedAt: data.reviewedAt,
      },
      select: {
        driverId: true,
        accountHolderName: true,
        accountNumber: true,
        ifscCode: true,
        verificationStatus: true,
        rejectedFields: true,
        rejectionReason: true,
        fieldRejectionReasons: true,
        reviewedAt: true,
        updatedAt: true,
      },
    });
    return mapBankAccountRecord(record);
  }

  public async getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    const driver = await this.db.driver.findUnique({
      where: { id: driverId },
      select: { id: true, driverCode: true },
    });
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }
    const [unavailableRows, trips] = await Promise.all([
      this.db.leaveRequest.findMany({
        where: { driverId, responseStatus: 'NO', requestStatus: 'APPROVED' },
        orderBy: { forDate: 'asc' },
        select: { forDate: true },
      }),
      this.db.trip.findMany({
        where: { driverId, status: 'ASSIGNED' },
        orderBy: { scheduledAt: 'asc' },
        select: { scheduledAt: true },
      }),
    ]);

    const unavailableDates: string[] = unavailableRows.map((row: any) =>
      row.forDate instanceof Date
        ? row.forDate.toISOString().slice(0, 10)
        : String(row.forDate).slice(0, 10)
    );

    const tripAssignedDates: string[] = Array.from(
      new Set<string>(
        trips.map((t: any) =>
          t.scheduledAt instanceof Date
            ? toDriverCalendarDate(t.scheduledAt)
            : String(t.scheduledAt).slice(0, 10)
        )
      )
    );

    return {
      driverId: driver.id,
      driverCode: driver.driverCode,
      unavailableDates,
      tripAssignedDates,
    };
  }
}
