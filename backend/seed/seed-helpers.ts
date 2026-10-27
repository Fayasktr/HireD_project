import {
  AdminRole,
  DriverStatus,
  PrismaClient,
  TripStatus,
  UserStatus,
  type DriverFuelCapability,
  type DriverGearCapability,
  type DriverVehicleCapability,
} from '@prisma/client';

export async function ensureAdminUser(
  prisma: PrismaClient,
  email: string,
  passwordHash: string,
  role: AdminRole = AdminRole.SUPER_ADMIN,
) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, status: UserStatus.ACTIVE },
    create: { email, passwordHash, status: UserStatus.ACTIVE, fullName: 'Seed Admin' },
  });
  await prisma.admin.upsert({
    where: { userId: user.id },
    update: { role },
    create: { userId: user.id, role },
  });
  return user;
}

export async function ensureDriverProfile(
  prisma: PrismaClient,
  input: {
    driverCode: string;
    email: string;
    phone: string;
    fullName: string;
    passwordHash: string;
    district?: string;
    pincode?: string;
    locality?: string;
    vehicleTypes: DriverVehicleCapability[];
    fuelTypes: DriverFuelCapability[];
    gearTypes: DriverGearCapability[];
    status: DriverStatus;
  },
) {
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {
      fullName: input.fullName,
      phone: input.phone,
      passwordHash: input.passwordHash,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: input.email,
      fullName: input.fullName,
      phone: input.phone,
      passwordHash: input.passwordHash,
      status: UserStatus.ACTIVE,
    },
  });

  const existing = await prisma.driver.findUnique({ where: { driverCode: input.driverCode } });
  if (existing) {
    return prisma.driver.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        district: input.district,
        pincode: input.pincode,
        locality: input.locality,
        vehicleTypes: input.vehicleTypes,
        fuelTypes: input.fuelTypes,
        gearTypes: input.gearTypes,
      },
      include: { user: true },
    });
  }

  return prisma.driver.create({
    data: {
      userId: user.id,
      driverCode: input.driverCode,
      district: input.district,
      pincode: input.pincode,
      locality: input.locality,
      vehicleTypes: input.vehicleTypes,
      fuelTypes: input.fuelTypes,
      gearTypes: input.gearTypes,
      status: input.status,
    },
    include: { user: true },
  });
}

export async function ensureSimpleTrip(
  prisma: PrismaClient,
  input: {
    code: string;
    driverId: string;
    status: TripStatus;
    scheduledAt: Date;
    company: string;
    pickupLatitude: number;
    pickupLongitude: number;
    destinationLatitude: number;
    destinationLongitude: number;
    pickupAddress: string;
    dropAddress: string;
    vehicleNeeded: string;
    distanceKm: number;
    etaMinutes: number;
    contactName: string;
    contactPhone: string;
    contactCompanyLabel: string;
  },
) {
  const trip = await prisma.trip.upsert({
    where: { code: input.code },
    update: {
      driverId: input.driverId,
      status: input.status,
      scheduledAt: input.scheduledAt,
      company: input.company,
    },
    create: {
      code: input.code,
      driverId: input.driverId,
      status: input.status,
      scheduledAt: input.scheduledAt,
      company: input.company,
    },
  });

  await prisma.tripRoute.upsert({
    where: { tripId: trip.id },
    update: {
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      vehicleNeeded: input.vehicleNeeded,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
    create: {
      tripId: trip.id,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      vehicleNeeded: input.vehicleNeeded,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
  });

  await prisma.tripContact.upsert({
    where: { tripId: trip.id },
    update: {
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactCompanyLabel: input.contactCompanyLabel,
    },
    create: {
      tripId: trip.id,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactCompanyLabel: input.contactCompanyLabel,
    },
  });

  await prisma.tripExecution.upsert({
    where: { tripId: trip.id },
    update: {},
    create: { tripId: trip.id },
  });

  return trip;
}

export async function findCompanyIdByEmail(prisma: PrismaClient, email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { company: { select: { id: true } } },
  });
  return user?.company?.id ?? null;
}
