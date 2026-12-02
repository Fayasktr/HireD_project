/**
 * Shared helpers to flatten normalized Order / Trip child relations into the
 * legacy flat field shapes expected by admin-orders DTOs and services.
 */

export type NestedCompanyVehicle = {
  id?: string;
  vehicleType?: string;
  fuelType?: string;
  transmission?: string;
  registrationNumber?: string;
  makeAndModel?: string;
};

export type NestedOrderChildren = {
  route?: {
    pickupAddress?: string | null;
    pickupShortName?: string | null;
    pickupLatitude?: unknown;
    pickupLongitude?: unknown;
    dropAddress?: string | null;
    dropShortName?: string | null;
    dropLatitude?: unknown;
    dropLongitude?: unknown;
    scheduledAt?: Date | null;
    scheduledStartAt?: Date | null;
    scheduledEndAt?: Date | null;
    reportingAt?: Date | null;
    distanceKm?: unknown;
    etaMinutes?: number | null;
  } | null;
  vehicleRequirement?: {
    vehicleId?: string | null;
    secondaryVehicleId?: string | null;
    vehicleNeeded?: string | null;
    automatic?: boolean;
    isElectric?: boolean;
    draftVehicleData?: unknown;
    vehicle?: NestedCompanyVehicle | null;
    secondaryVehicle?: NestedCompanyVehicle | null;
  } | null;
  contact?: {
    contactName?: string | null;
    contactPhone?: string | null;
    additionalPhones?: string[];
    contactEmail?: string | null;
  } | null;
  fare?: {
    amount?: unknown;
    fareConfirmedAt?: Date | null;
    fareConfirmedBy?: string | null;
    fareAdjustmentNote?: string | null;
  } | null;
  cancellation?: {
    cancellationFee?: unknown;
    cancellationReason?: string | null;
    cancelledAt?: Date | null;
    cancelledBy?: string | null;
  } | null;
  rejection?: {
    rejectionReason?: string | null;
    rejectionNotedAt?: Date | null;
  } | null;
  notes?: string | null;
};

export type NestedTripChildren = {
  route?: {
    pickupLatitude?: unknown;
    pickupLongitude?: unknown;
    destinationLatitude?: unknown;
    destinationLongitude?: unknown;
    pickupAddress?: string | null;
    dropAddress?: string | null;
    routeShortLabel?: string | null;
    vehicleNeeded?: string | null;
    distanceKm?: unknown;
    etaMinutes?: number | null;
  } | null;
  contact?: {
    contactName?: string | null;
    contactPhone?: string | null;
    contactCompanyLabel?: string | null;
  } | null;
  execution?: {
    dropOtp?: string | null;
    yardReceiverOtp?: string | null;
    b2cLinkOtp?: string | null;
    startOdometerReading?: unknown;
    endOdometerReading?: unknown;
    odometerDistanceKm?: unknown;
    gpsDistanceKm?: unknown;
    discrepancyPercent?: unknown;
    vehiclePhotos?: unknown;
    secondaryVehiclePhotos?: unknown;
    closeVehiclePhotos?: unknown;
    handoverChecklist?: unknown;
    customChecklistItems?: unknown;
    startLatitude?: unknown;
    startLongitude?: unknown;
    endLatitude?: unknown;
    endLongitude?: unknown;
    startedAt?: Date | null;
    completedAt?: Date | null;
    endedAt?: Date | null;
  } | null;
  closure?: {
    outcome?: string | null;
    closedBy?: string | null;
    closureNote?: string | null;
    closureNotedAt?: Date | null;
  } | null;
  commercial?: {
    walletCreditAmount?: unknown;
    payoutStatus?: string | null;
    payoutCreditedAt?: Date | null;
  } | null;
  b2cDetail?: {
    packageId?: string | null;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string | null;
    extraContactPhone?: string | null;
    trackingToken?: string;
    customerRating?: number | null;
    customerFeedback?: string | null;
    isOnTime?: boolean | null;
    invoicedAt?: Date | null;
    package?: {
      id?: string;
      name?: string;
    } | null;
  } | null;
  notes?: string | null;
};

export type NestedCompanyUser = {
  id: string;
  companyName: string;
  contactPerson: string;
  isActive?: boolean;
  driverSplitPercent?: unknown;
  companySplitPercent?: unknown;
  user?: {
    email?: string | null;
    phone?: string | null;
    fullName?: string | null;
  } | null;
};

export type NestedDriverUser = {
  id: string;
  driverCode: string;
  vehicleTypes?: string[];
  fuelTypes?: string[];
  gearTypes?: string[];
  status?: string;
  user?: {
    fullName?: string | null;
    phone?: string | null;
  } | null;
};

export function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapNestedVehicle(v: NestedCompanyVehicle | null | undefined) {
  if (!v) return null;
  return {
    id: v.id,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    transmission: v.transmission,
    registrationNumber: v.registrationNumber,
    makeAndModel: v.makeAndModel,
  };
}

export function flattenOrderChildren(record: NestedOrderChildren) {
  const route = record.route;
  const vr = record.vehicleRequirement;
  const contact = record.contact;
  const fare = record.fare;
  const cancellation = record.cancellation;
  const rejection = record.rejection;

  return {
    pickupAddress: route?.pickupAddress ?? null,
    pickupShortName: route?.pickupShortName ?? null,
    pickupLatitude: num(route?.pickupLatitude),
    pickupLongitude: num(route?.pickupLongitude),
    dropAddress: route?.dropAddress ?? null,
    dropShortName: route?.dropShortName ?? null,
    dropLatitude: num(route?.dropLatitude),
    dropLongitude: num(route?.dropLongitude),
    scheduledAt: route?.scheduledAt ?? null,
    scheduledStartAt: route?.scheduledStartAt ?? null,
    scheduledEndAt: route?.scheduledEndAt ?? null,
    reportingAt: route?.reportingAt ?? null,
    distanceKm: num(route?.distanceKm),
    etaMinutes: route?.etaMinutes ?? null,
    vehicleId: vr?.vehicleId ?? null,
    secondaryVehicleId: vr?.secondaryVehicleId ?? null,
    vehicleNeeded: vr?.vehicleNeeded ?? null,
    automatic: vr?.automatic ?? false,
    isElectric: vr?.isElectric ?? false,
    draftVehicleData: vr?.draftVehicleData ?? null,
    vehicle: mapNestedVehicle(vr?.vehicle),
    secondaryVehicle: mapNestedVehicle(vr?.secondaryVehicle),
    contactName: contact?.contactName ?? null,
    contactPhone: contact?.contactPhone ?? null,
    additionalPhones: Array.isArray(contact?.additionalPhones) ? contact.additionalPhones : [],
    contactEmail: contact?.contactEmail ?? null,
    amount: num(fare?.amount),
    estimatedAmount: num((fare as { estimatedAmount?: unknown } | null)?.estimatedAmount),
    fareConfirmedAt: fare?.fareConfirmedAt ?? null,
    fareConfirmedBy: fare?.fareConfirmedBy ?? null,
    fareAdjustmentNote: fare?.fareAdjustmentNote ?? null,
    cancellationFee: num(cancellation?.cancellationFee),
    cancellationReason: cancellation?.cancellationReason ?? null,
    cancelledAt: cancellation?.cancelledAt ?? null,
    cancelledBy: cancellation?.cancelledBy ?? null,
    rejectionReason: rejection?.rejectionReason ?? null,
    rejectionNotedAt: rejection?.rejectionNotedAt ?? null,
  };
}

export function flattenTripChildren(record: NestedTripChildren) {
  const execution = record.execution;
  const closure = record.closure;
  const commercial = record.commercial;
  const b2c = record.b2cDetail;
  return {
    dropOtp: execution?.dropOtp ?? null,
    yardReceiverOtp: execution?.yardReceiverOtp ?? null,
    b2cLinkOtp: execution?.b2cLinkOtp ?? null,
    startOdometerReading: num(execution?.startOdometerReading),
    endOdometerReading: num(execution?.endOdometerReading),
    odometerDistanceKm: num(execution?.odometerDistanceKm),
    gpsDistanceKm: num(execution?.gpsDistanceKm),
    discrepancyPercent: num(execution?.discrepancyPercent),
    vehiclePhotos: execution?.vehiclePhotos ?? null,
    secondaryVehiclePhotos: execution?.secondaryVehiclePhotos ?? null,
    closeVehiclePhotos: execution?.closeVehiclePhotos ?? null,
    handoverChecklist: (execution?.handoverChecklist as Record<string, unknown> | null) ?? null,
    customChecklistItems: execution?.customChecklistItems ?? null,
    startLatitude: num(execution?.startLatitude),
    startLongitude: num(execution?.startLongitude),
    endLatitude: num(execution?.endLatitude),
    endLongitude: num(execution?.endLongitude),
    startedAt: execution?.startedAt ?? null,
    completedAt: execution?.completedAt ?? null,
    endedAt: execution?.endedAt ?? null,
    outcome: closure?.outcome ?? null,
    closedBy: closure?.closedBy ?? null,
    closureNote: closure?.closureNote ?? null,
    closureNotedAt: closure?.closureNotedAt ?? null,
    walletCreditAmount: num(commercial?.walletCreditAmount),
    payoutStatus: commercial?.payoutStatus ?? null,
    payoutCreditedAt: commercial?.payoutCreditedAt ?? null,
    b2cDetail: b2c
      ? {
          packageId: b2c.packageId ?? null,
          packageName: b2c.package?.name ?? null,
          customerName: b2c.customerName ?? '',
          customerPhone: b2c.customerPhone ?? '',
          customerEmail: b2c.customerEmail ?? null,
          extraContactPhone: b2c.extraContactPhone ?? null,
          trackingToken: b2c.trackingToken ?? '',
          customerRating: b2c.customerRating ?? null,
          customerFeedback: b2c.customerFeedback ?? null,
          isOnTime: b2c.isOnTime ?? null,
          invoicedAt: b2c.invoicedAt ? b2c.invoicedAt.toISOString() : null,
        }
      : null,
  };
}

export function flattenCompanyContact(company: NestedCompanyUser | null | undefined) {
  if (!company) return null;
  return {
    id: company.id,
    companyName: company.companyName,
    contactPerson: company.contactPerson,
    contactEmail: company.user?.email ?? '',
    contactPhone: company.user?.phone ?? '',
    isActive: company.isActive,
    driverSplitPercent:
      company.driverSplitPercent !== undefined && company.driverSplitPercent !== null
        ? Number(company.driverSplitPercent)
        : undefined,
    companySplitPercent:
      company.companySplitPercent !== undefined && company.companySplitPercent !== null
        ? Number(company.companySplitPercent)
        : undefined,
  };
}

export function flattenDriverIdentity(driver: NestedDriverUser | null | undefined) {
  if (!driver) return null;
  return {
    id: driver.id,
    driverCode: driver.driverCode,
    fullName: driver.user?.fullName ?? '',
    phone: driver.user?.phone ?? '',
    vehicleTypes: driver.vehicleTypes ?? [],
    fuelTypes: driver.fuelTypes ?? [],
    gearTypes: driver.gearTypes ?? [],
    status: driver.status,
  };
}

/** Soft payroll-freeze state reconstructed from order.notes (columns removed). */
export function parsePayrollFreezeFromNotes(notes: string | null | undefined) {
  const text = notes ?? '';
  const isPayrollFrozen = /Payroll frozen by admin/.test(text);
  const splitPayoutAllocated = /Split payout pool allocated by admin/.test(text);

  const driverShareMatch = text.match(/Driver share: ₹([\d.]+)/);
  const companyShareMatch = text.match(/Company share: ₹([\d.]+)/);
  const frozenAtMatch = [...text.matchAll(/\[([^\]]+)\] Payroll frozen by admin/g)].pop();
  const frozenByMatch = [...text.matchAll(/Payroll frozen by admin ([^\s.]+)/g)].pop();

  return {
    isPayrollFrozen,
    splitPayoutAllocated,
    frozenDriverShare: driverShareMatch ? Number(driverShareMatch[1]) : null,
    frozenCompanyShare: companyShareMatch ? Number(companyShareMatch[1]) : null,
    payrollFrozenAt: frozenAtMatch?.[1] ? new Date(frozenAtMatch[1]) : null,
    payrollFrozenBy: frozenByMatch?.[1] ?? null,
  };
}

const companyVehicleSelect = {
  id: true,
  vehicleType: true,
  fuelType: true,
  transmission: true,
  registrationNumber: true,
  makeAndModel: true,
} as const;

export const orderChildrenInclude = {
  route: true,
  vehicleRequirement: {
    include: {
      vehicle: { select: companyVehicleSelect },
      secondaryVehicle: { select: companyVehicleSelect },
    },
  },
  contact: true,
  fare: true,
  cancellation: true,
  rejection: true,
} as const;

export const driverUserSelect = {
  id: true,
  driverCode: true,
  vehicleTypes: true,
  fuelTypes: true,
  gearTypes: true,
  status: true,
  user: {
    select: {
      fullName: true,
      phone: true,
    },
  },
} as const;

export const companyUserSelect = {
  id: true,
  companyName: true,
  contactPerson: true,
  isActive: true,
  driverSplitPercent: true,
  companySplitPercent: true,
  user: {
    select: {
      email: true,
      phone: true,
      fullName: true,
    },
  },
} as const;

export const tripChildrenInclude = {
  route: true,
  contact: true,
  execution: true,
  closure: true,
  commercial: true,
  b2cDetail: {
    include: {
      package: { select: { id: true, name: true } },
    },
  },
} as const;
