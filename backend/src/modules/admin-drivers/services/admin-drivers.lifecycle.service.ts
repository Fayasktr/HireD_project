import {
  ActivateDriverResponseDto,
  AdminDriverKYCOverviewDto,
  AdminDriverProfileDetailDto,
  DriverContractActor,
  DriverDocumentStatus,
  DriverStatus,
  IAdminDriversRepository,
  REQUIRED_KYC_SLOTS,
  SuspendDriverDto,
  SuspendDriverResponseDto,
  UpdateDriverStatusDto,
  UpdateDriverStatusResult,
} from '../types/admin-drivers.types.js';
import { hasPriceVisibility } from '@shared/constants/staff-roles.js';
import { BadRequestError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import { INotificationService } from '@modules/notifications/index.js';

export interface LifecycleServiceHost {
  readonly repository: IAdminDriversRepository;
  readonly notificationService: INotificationService;
  activateDriver(driverId: string): Promise<ActivateDriverResponseDto>;
  getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto>;
}

// update driver status with safety invariants
export async function executeDriverStatusUpdate(
  host: LifecycleServiceHost,
  driverId: string,
  dto: UpdateDriverStatusDto
): Promise<UpdateDriverStatusResult> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  if (driver.status === dto.status) {
    throw new BadRequestError(`Driver is already in ${dto.status} status.`);
  }

  if (dto.status === DriverStatus.PENDING_ONBOARDING) {
    throw new BadRequestError('Transition to PENDING_ONBOARDING is not permitted.');
  }
  if (dto.status === DriverStatus.PENDING_REVIEW) {
    throw new BadRequestError(
      `Transition from ${driver.status} to PENDING_REVIEW is not permitted via status desk.`
    );
  }

  if (dto.status === DriverStatus.SUSPENDED) {
    if (!dto.reason || dto.reason.trim().length < 10) {
      throw new BadRequestError(
        'Reason is mandatory and must be at least 10 characters when suspending a driver'
      );
    }

    const activeTripsCount = await host.repository.findActiveTripsCountByDriverId(driverId);
    if (activeTripsCount > 0) {
      throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
    }
  }

  if (dto.status === DriverStatus.ACTIVE) {
    const documents = await host.repository.findDocumentsByDriverId(driverId);
    const approvedSlots = new Set<string>();
    for (const doc of documents) {
      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedSlots.add(`${doc.documentType}_${doc.side}`);
      }
    }

    const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
      approvedSlots.has(`${slot.documentType}_${slot.side}`)
    );

    if (!isFullyCompliant) {
      throw new BadRequestError(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    }
  }

  const result = await host.repository.updateDriverStatusWithAudit({
    driverId,
    targetStatus: dto.status,
    reason: dto.reason?.trim() ?? null,
  });

  logger.info(
    {
      audit: true,
      event: 'DRIVER_STATUS_TRANSITION',
      driverId,
      driverCode: driver.driverCode,
      previousStatus: driver.status,
      newStatus: dto.status,
      reason: dto.reason?.trim() ?? null,
      revokedSessionsCount: result.revokedSessionsCount,
    },
    'Driver account status transitioned by administrator'
  );

  if (dto.status === DriverStatus.ACTIVE) {
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Account Activated! 🎉',
      body: 'Your driver account has been activated. You are now eligible to receive trip assignments.',
      data: { type: 'ACCOUNT_ACTIVATED', status: 'ACTIVE' },
    });
  } else if (dto.status === DriverStatus.SUSPENDED) {
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Account Suspended',
      body: `Your driver account has been suspended: ${dto.reason ?? 'Please contact admin support.'}`,
      data: { type: 'ACCOUNT_SUSPENDED', status: 'SUSPENDED', reason: dto.reason ?? '' },
    });
  }

  return {
    driver: result.driver.toJSON(),
    previousStatus: result.previousStatus,
    newStatus: result.newStatus,
    revokedSessionsCount: result.revokedSessionsCount,
    reason: result.reason ?? null,
    updatedAt: result.updatedAt,
  };
}

// suspend driver account with ongoing trip guard and reassignment alert
export async function executeDriverSuspension(
  host: LifecycleServiceHost,
  driverId: string,
  dto: SuspendDriverDto
): Promise<SuspendDriverResponseDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  if (driver.status === DriverStatus.SUSPENDED) {
    throw new BadRequestError('Driver is already suspended.');
  }

  const ongoingTripsCount = await host.repository.findOngoingTripsCountByDriverId(driverId);
  if (ongoingTripsCount > 0) {
    throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
  }

  const result = await host.repository.suspendDriverWithTripImpact({
    driverId,
    reason: dto.reason,
  });

  const impactedTripsCount = result.impactedUpcomingTrips.length;
  const reassignmentRequired = impactedTripsCount > 0;

  if (reassignmentRequired) {
    logger.warn(
      {
        audit: true,
        event: 'TRIP_REASSIGNMENT_ALERT',
        severity: 'HIGH',
        driverId,
        driverCode: driver.driverCode,
        impactedTripsCount,
        tripCodes: result.impactedUpcomingTrips.map((t) => t.tripCode),
      },
      'Driver suspended with upcoming assigned trips. Reassignment required immediately.'
    );
  }

  logger.info(
    {
      audit: true,
      event: 'DRIVER_SUSPENDED',
      driverId,
      driverCode: driver.driverCode,
      previousStatus: result.previousStatus,
      newStatus: result.newStatus,
      reason: result.reason,
      revokedSessionsCount: result.revokedSessionsCount,
      impactedTripsCount,
    },
    'Driver account suspended by administrator'
  );

  void host.notificationService.sendToDriver({
    driverId,
    title: 'Account Suspended',
    body: `Your driver account has been suspended: ${dto.reason}. Contact support if you need assistance.`,
    data: { type: 'ACCOUNT_SUSPENDED', status: 'SUSPENDED', reason: dto.reason },
  });

  return {
    driver: result.driver.toJSON(),
    previousStatus: result.previousStatus,
    newStatus: result.newStatus,
    reason: result.reason,
    revokedSessionsCount: result.revokedSessionsCount,
    impactedTripsCount,
    reassignmentRequired,
    impactedUpcomingTrips: result.impactedUpcomingTrips,
    suspendedAt: result.suspendedAt,
  };
}

// activate compliant driver account
export async function executeDriverActivation(
  host: LifecycleServiceHost,
  driverId: string
): Promise<ActivateDriverResponseDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  if (driver.status === DriverStatus.ACTIVE) {
    throw new BadRequestError('Driver is already active.');
  }

  const documents = await host.repository.findDocumentsByDriverId(driverId);
  const approvedSlots = new Set<string>();
  for (const doc of documents) {
    if (doc.status === DriverDocumentStatus.APPROVED) {
      approvedSlots.add(`${doc.documentType}_${doc.side}`);
    }
  }

  const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
    approvedSlots.has(`${slot.documentType}_${slot.side}`)
  );

  if (!isFullyCompliant) {
    throw new BadRequestError(
      'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
    );
  }

  const result = await host.repository.activateDriver(driverId);

  logger.info(
    {
      audit: true,
      event: 'DRIVER_ACTIVATED',
      driverId,
      driverCode: driver.driverCode,
      previousStatus: result.previousStatus,
      newStatus: DriverStatus.ACTIVE,
    },
    'Driver account activated by administrator'
  );

  void host.notificationService.sendToDriver({
    driverId,
    title: 'Account Activated! 🎉',
    body: 'Your driver account is active. You can now go online to receive trips.',
    data: { type: 'ACCOUNT_ACTIVATED', status: 'ACTIVE' },
  });

  return {
    driver: result.driver.toJSON(),
    previousStatus: result.previousStatus,
    newStatus: DriverStatus.ACTIVE,
    activatedAt: result.activatedAt,
    kycSummary: {
      totalRequired: REQUIRED_KYC_SLOTS.length,
      approvedCount: approvedSlots.size,
      isFullyCompliant: true,
    },
  };
}

// reactivate suspended driver account
export async function executeDriverReactivation(
  host: LifecycleServiceHost,
  driverId: string
): Promise<ActivateDriverResponseDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  if (driver.status !== DriverStatus.SUSPENDED) {
    throw new BadRequestError('Only suspended drivers can be reactivated.');
  }

  return host.activateDriver(driverId);
}

// fetch driver profile and fleet audit summary
export async function fetchDriverProfileDetails(
  host: LifecycleServiceHost,
  driverId: string,
  actor?: DriverContractActor
): Promise<AdminDriverProfileDetailDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  const [
    kycOverview,
    ongoingTrip,
    upcomingAssignedTrips,
    totalCompletedTripsCount,
    availability,
    contract,
  ] = await Promise.all([
    host.getDriverDocuments(driverId),
    host.repository.findOngoingTripByDriverId(driverId),
    host.repository.findUpcomingAssignedTripsByDriverId(driverId),
    host.repository.countCompletedTripsByDriverId(driverId),
    host.repository.getDriverAvailability(driverId).catch(() => ({
      driverId,
      unavailableDates: [],
      tripAssignedDates: [],
    })),
    host.repository.findDriverContract(driverId),
  ]);

  const isAvailableForDispatch = driver.status === DriverStatus.ACTIVE && ongoingTrip === null;
  const canSeePay = actor ? hasPriceVisibility(actor) : true;

  return {
    driver: {
      ...driver.toJSON(),
      driverType: contract?.driverType,
      monthlySalary: canSeePay ? (contract?.monthlySalary ?? null) : null,
      salaryPayoutPercent: canSeePay ? (contract?.salaryPayoutPercent ?? null) : null,
      regionId: contract?.regionId ?? driver.regionId,
      assignedRegions: contract?.assignedRegions ?? (driver.regionId ? [driver.regionId] : []),
      unavailableDates: availability.unavailableDates,
      tripAssignedDates: availability.tripAssignedDates,
    },
    kyc: {
      summary: kycOverview.compliance,
      slots: kycOverview.slots,
    },
    ongoingTrip,
    upcomingAssignedTrips,
    fleetReadiness: {
      isAvailableForDispatch,
      activeOngoingTripsCount: ongoingTrip ? 1 : 0,
      upcomingAssignedTripsCount: upcomingAssignedTrips.length,
      totalCompletedTripsCount,
      kycCompliant: kycOverview.compliance.isFullyCompliant,
    },
    unavailableDates: availability.unavailableDates,
    tripAssignedDates: availability.tripAssignedDates,
  };
}
