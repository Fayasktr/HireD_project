/**
 * Flatten normalized Order / Trip children for company trip-request DTOs.
 */

export function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export const tripAssignmentInclude = {
  company: {
    select: {
      companyName: true,
    },
  },
  route: true,
  vehicleRequirement: {
    include: {
      vehicle: {
        select: {
          makeAndModel: true,
          registrationNumber: true,
          transmission: true,
          fuelType: true,
        },
      },
    },
  },
  contact: true,
  cancellation: true,
  rejection: { select: { rejectionReason: true } },
  trip: {
    include: {
      execution: true,
      closure: true,
      driver: {
        select: {
          id: true,
          vehicleTypes: true,
          fuelTypes: true,
          gearTypes: true,
          user: {
            select: {
              fullName: true,
              phone: true,
            },
          },
        },
      },
    },
  },
} as const;
