import { CompanyTripRequestEntity, OrderStatus } from '../types/company-trip-requests.types.js';

// shape list item view
export function presentTripRequestListItem(item: CompanyTripRequestEntity) {
  return {
    id: item.id,
    code: item.code,
    status: item.status,
    companyId: item.companyId,
    companyName: item.companyName,
    pickupAddress: item.pickupAddress,
    dropAddress: item.dropAddress,
    scheduledAt: item.scheduledAt ? item.scheduledAt.toISOString() : null,
    vehicleId: item.vehicleId,
    vehicleMakeAndModel: item.vehicleMakeAndModel,
    vehicleNumber: item.vehicleRegistrationNumber,
    transmission: item.transmission,
    fuelType: item.fuelType,
    automatic: item.automatic,
    isElectric: item.isElectric,
    distanceKm: item.distanceKm,
    etaMinutes: item.etaMinutes,
    isCreditHeld: item.isCreditHeld,
    ...(item.isCreditHeld ? { creditHeldReason: item.creditHeldReason } : {}),
    category: item.category,
    secondaryVehicleId: item.secondaryVehicleId,
    secondaryVehicle: item.secondaryVehicle,
    workType: item.workType,
    otpRequired: item.otpRequired,
    yardRuleRequired: item.yardRuleRequired,
    customChecklistConfig: item.customChecklistConfig,
    tripAmount: item.tripAmount,
    tripAmout: item.tripAmount,
    estimatedAmount: item.estimatedAmount,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

// shape detail item view
export function presentTripRequestDetailItem(item: CompanyTripRequestEntity) {
  return {
    id: item.id,
    code: item.code,
    status: item.status,
    companyName: item.companyName,
    ...(item.status === OrderStatus.REJECTED ? { rejectionReason: item.rejectionReason } : {}),
    isCreditHeld: item.isCreditHeld,
    ...(item.isCreditHeld ? { creditHeldReason: item.creditHeldReason } : {}),
    category: item.category,
    secondaryVehicleId: item.secondaryVehicleId,
    secondaryVehicle: item.secondaryVehicle,
    workType: item.workType,
    otpRequired: item.otpRequired,
    yardRuleRequired: item.yardRuleRequired,
    customChecklistConfig: item.customChecklistConfig,
    tripAmount: item.tripAmount,
    tripAmout: item.tripAmount,
    estimatedAmount: item.estimatedAmount,
    pickupAddress: item.pickupAddress,
    pickupLatitude: item.pickupLatitude,
    pickupLongitude: item.pickupLongitude,
    dropAddress: item.dropAddress,
    dropLatitude: item.dropLatitude,
    dropLongitude: item.dropLongitude,
    scheduledAt: item.scheduledAt ? item.scheduledAt.toISOString() : null,
    vehicleId: item.vehicleId,
    vehicleMakeAndModel: item.vehicleMakeAndModel,
    vehicleNumber: item.vehicleRegistrationNumber,
    transmission: item.transmission,
    automatic: item.automatic,
    isElectric: item.isElectric,
    notes: item.notes,
    distanceKm: item.distanceKm,
    etaMinutes: item.etaMinutes,
    tripStatus: item.assignment?.status ?? null,
    assignment: item.assignment
      ? {
          status: item.assignment.status,
          driver: {
            fullName: item.assignment.driver.fullName,
            phone: item.assignment.driver.phone,
          },
        }
      : null,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}
