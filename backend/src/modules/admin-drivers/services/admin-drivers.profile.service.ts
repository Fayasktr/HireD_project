import {
  AdminDriverKYCOverviewDto,
  AdminDriverProfileDetailDto,
  DriverContractActor,
  DriverStatus,
  IAdminDriversRepository,
} from '../types/admin-drivers.types';
import { hasPriceVisibility } from '@shared/constants/staff-roles';
import { NotFoundError } from '@shared/errors/app.error';

// fetch driver profile and fleet audit summary
export async function fetchDriverProfileDetails(
  repository: Pick<IAdminDriversRepository,
    'findById' | 'findOngoingTripByDriverId' | 'findUpcomingAssignedTripsByDriverId'
    | 'getDriverTripCounts' | 'getDriverAvailability' | 'findDriverContract'>,
  getDriverDocuments: (driverId: string) => Promise<AdminDriverKYCOverviewDto>,
  driverId: string,
  actor?: DriverContractActor
): Promise<AdminDriverProfileDetailDto> {
  const driver = await repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  const [
    kycOverview,
    ongoingTrip,
    upcomingAssignedTrips,
    tripCounts,
    availability,
    contract,
  ] = await Promise.all([
    getDriverDocuments(driverId),
    repository.findOngoingTripByDriverId(driverId),
    repository.findUpcomingAssignedTripsByDriverId(driverId),
    repository.getDriverTripCounts(driverId),
    repository.getDriverAvailability(driverId).catch(() => ({
      driverId,
      unavailableDates: [],
      tripAssignedDates: [],
    })),
    repository.findDriverContract(driverId),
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
      ...tripCounts,
      upcomingAssignedTripsCount: upcomingAssignedTrips.length,
      kycCompliant: kycOverview.compliance.isFullyCompliant,
    },
    unavailableDates: availability.unavailableDates,
    tripAssignedDates: availability.tripAssignedDates,
  };
}
