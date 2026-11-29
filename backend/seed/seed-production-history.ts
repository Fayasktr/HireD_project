import crypto from 'node:crypto';
import {
  AdminRole,
  ApprovalRequestType,
  ApprovalStatus,
  AvailabilityResponseStatus,
  B2cTripType,
  ClientPricingMode,
  CompanyCreditLedgerType,
  CompanyLoginMethod,
  ConcernReason,
  ConcernStatus,
  ConcernType,
  DriverBankVerificationStatus,
  DriverDevicePlatform,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  DriverType,
  DriverVerificationStage,
  LeaveRequestStatus,
  OrderSource,
  OrderStatus,
  Prisma,
  PrismaClient,
  SalaryAccrualStatus,
  StatementStatus,
  TransactionCategory,
  TransactionPartyType,
  TransactionType,
  TripActivityActorType,
  TripActivityEventType,
  TripCategory,
  TripClosedBy,
  TripEntityType,
  TripExpenseStatus,
  TripExpenseType,
  TripOutcome,
  TripPayoutHoldStatus,
  TripPayoutStatus,
  TripStatus,
  UserStatus,
} from '@prisma/client';
import argon2 from 'argon2';
import dotenv from 'dotenv';
import {
  B2C_PACKAGE_SEEDS,
  PROD_COMPANIES,
  PROD_DRIVERS,
  PROD_REGIONS,
  PROD_ROUTES,
  PROD_STAFF,
  type CompanySeed,
} from './prod-seed-data.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const ANCHOR_DATE_IST = '2026-11-28';

function detUuid(key: string): string {
  const hex = crypto.createHash('sha256').update(key).digest('hex').slice(0, 32).split('');
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const s = hex.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function istDateToUtc(year: number, month: number, day: number, hourIst: number, minuteIst = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hourIst, minuteIst, 0, 0) - IST_OFFSET_MS);
}

function istDateOnly(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeClientFare(
  bands: Array<{ min: number; max: number | null; base: number; rate: number }>,
  mode: ClientPricingMode,
  distanceKm: number,
): number {
  const sorted = [...bands].sort((a, b) => a.min - b.min);
  if (mode === ClientPricingMode.PROGRESSIVE) {
    let baseFare = 0;
    let distFare = 0;
    for (const b of sorted) {
      if (distanceKm <= b.min && !(b.min === 0 && distanceKm === 0)) continue;
      const upper = b.max === null || distanceKm < b.max ? distanceKm : b.max;
      const km = Math.max(0, upper - b.min);
      if (b.min === 0) baseFare += b.base;
      distFare += km * b.rate;
    }
    return Math.round(baseFare + distFare);
  }
  const matched =
    sorted.find((b) => distanceKm >= b.min && (b.max === null || distanceKm < b.max)) ?? sorted[sorted.length - 1];
  const billableKm = mode === ClientPricingMode.TOTAL_KM ? distanceKm : Math.max(0, distanceKm - matched.min);
  return Math.round(matched.base + billableKm * matched.rate);
}

function computeDriverPayout(distanceKm: number, isNight: boolean, driverType: DriverType, clientFare: number): {
  baseRate: number;
  applicablePercent: number;
  calculatedAmount: number;
  outsourcedAmount: number | null;
} {
  let std = 350;
  let night = 420;
  if (distanceKm >= 50) {
    std = 1400;
    night = 1650;
  } else if (distanceKm >= 25) {
    std = 900;
    night = 1050;
  } else if (distanceKm >= 10) {
    std = 550;
    night = 650;
  }
  const baseRate = isNight ? night : std;
  if (driverType === DriverType.SALARIED) {
    return {
      baseRate,
      applicablePercent: 25,
      calculatedAmount: round2(baseRate * 0.25),
      outsourcedAmount: null,
    };
  }
  if (driverType === DriverType.OUTSOURCED) {
    const out = round2(clientFare * 0.76);
    return {
      baseRate,
      applicablePercent: 100,
      calculatedAmount: out,
      outsourcedAmount: out,
    };
  }
  return {
    baseRate,
    applicablePercent: 100,
    calculatedAmount: baseRate,
    outsourcedAmount: null,
  };
}

const DEFAULT_BANDS = [
  { min: 0, max: 10, base: 300, rate: 20 },
  { min: 10, max: 25, base: 400, rate: 18 },
  { min: 25, max: null, base: 500, rate: 15 },
];

const MONTHS_14 = [
  { year: 2025, month: 10, key: '2025-10', code: '2510', days: 31 },
  { year: 2025, month: 11, key: '2025-11', code: '2511', days: 30 },
  { year: 2025, month: 12, key: '2025-12', code: '2512', days: 31 },
  { year: 2026, month: 1, key: '2026-01', code: '2601', days: 31 },
  { year: 2026, month: 2, key: '2026-02', code: '2602', days: 28 },
  { year: 2026, month: 3, key: '2026-03', code: '2603', days: 31 },
  { year: 2026, month: 4, key: '2026-04', code: '2604', days: 30 },
  { year: 2026, month: 5, key: '2026-05', code: '2605', days: 31 },
  { year: 2026, month: 6, key: '2026-06', code: '2606', days: 30 },
  { year: 2026, month: 7, key: '2026-07', code: '2607', days: 31 },
  { year: 2026, month: 8, key: '2026-08', code: '2608', days: 31 },
  { year: 2026, month: 9, key: '2026-09', code: '2609', days: 30 },
  { year: 2026, month: 10, key: '2026-10', code: '2610', days: 31 },
  { year: 2026, month: 11, key: '2026-11', code: '2611', days: 28 },
];

const REVIEW_COMMENTS = [
  'Punctual arrival and smooth highway driving.',
  'Handled automatic EV handover professionally.',
  'Customer praised polite behaviour and clean vehicle return.',
  'Delivered dealership vehicle ahead of schedule.',
  'Clear communication at yard gate and OTP handoff.',
  'Careful night driving across NH-66 corridor.',
];

const B2C_CUSTOMERS = [
  { name: 'Rohan Panicker', phone: '+919846110001', email: 'rohan.panicker@mail.in' },
  { name: 'Divya Sreedharan', phone: '+919846110002', email: 'divya.sreedharan@mail.in' },
  { name: 'Nithin Kuruvilla', phone: '+919846110003', email: 'nithin.k@mail.in' },
  { name: 'Aiswarya Rajeev', phone: '+919846110004', email: 'aiswarya.r@mail.in' },
  { name: 'Siddharth Menon', phone: '+919846110005', email: 'siddharth.m@mail.in' },
  { name: 'Sneha Varghese', phone: '+919846110006', email: 'sneha.v@mail.in' },
];

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'DummySeed@2026';
  const driverPassword = process.env.SEED_DRIVER_PASSWORD ?? 'DummySeed@2026';
  const companyPassword = process.env.SEED_COMPANY_PASSWORD ?? 'DummyCompany@2026';

  const [adminHash, driverHash, companyHash] = await Promise.all([
    argon2.hash(adminPassword, { type: argon2.argon2id }),
    argon2.hash(driverPassword, { type: argon2.argon2id }),
    argon2.hash(companyPassword, { type: argon2.argon2id }),
  ]);

  // 1. Regions
  const regionMap = new Map<string, { id: string; code: string; name: string }>();
  for (const r of PROD_REGIONS) {
    const row = await prisma.region.upsert({
      where: { code: r.code },
      update: { name: r.name, isActive: true },
      create: { name: r.name, code: r.code, isActive: true },
    });
    regionMap.set(r.code, row);
  }

  // Load existing actors so we preserve them cleanly
  const superAdmin = await prisma.admin.findFirst({ where: { role: AdminRole.SUPER_ADMIN }, include: { user: true } });
  const existingAdmin = await prisma.admin.findFirst({ where: { role: AdminRole.ADMIN }, include: { user: true } });
  if (!superAdmin || !existingAdmin) {
    throw new Error('Expected existing SUPER_ADMIN and ADMIN rows in database.');
  }

  // Update contact details on existing admins if blank so support contacts API works everywhere
  await prisma.admin.update({
    where: { userId: superAdmin.userId },
    data: {
      contactEmail: superAdmin.contactEmail ?? superAdmin.user.email,
      contactPhone: superAdmin.contactPhone ?? '+919895000001',
      whatsappOperationsNumber: superAdmin.whatsappOperationsNumber ?? '+919895000001',
      emergencyNumber: superAdmin.emergencyNumber ?? '+914842390100',
    },
  });
  await prisma.admin.update({
    where: { userId: existingAdmin.userId },
    data: {
      contactEmail: existingAdmin.contactEmail ?? existingAdmin.user.email,
      contactPhone: existingAdmin.contactPhone ?? existingAdmin.user.phone ?? '+918592820127',
      whatsappOperationsNumber: existingAdmin.whatsappOperationsNumber ?? '+918592820127',
      emergencyNumber: existingAdmin.emergencyNumber ?? '+914842390101',
    },
  });

  // 2. Staff across all roles + regions + zones + audit
  const staffByRole = new Map<string, { userId: string; fullName: string; role: AdminRole }>();
  staffByRole.set('SUPER_ADMIN', { userId: superAdmin.userId, fullName: superAdmin.user.fullName ?? 'Super Admin', role: AdminRole.SUPER_ADMIN });
  staffByRole.set('ADMIN', { userId: existingAdmin.userId, fullName: existingAdmin.user.fullName ?? 'Admin', role: AdminRole.ADMIN });

  for (const s of PROD_STAFF) {
    const user = await prisma.user.upsert({
      where: { email: s.email },
      update: {
        fullName: s.fullName,
        phone: s.phone,
        status: s.isDeactivated ? UserStatus.DEACTIVATED : UserStatus.ACTIVE,
      },
      create: {
        email: s.email,
        fullName: s.fullName,
        phone: s.phone,
        passwordHash: adminHash,
        status: s.isDeactivated ? UserStatus.DEACTIVATED : UserStatus.ACTIVE,
        emailVerifiedAt: istDateToUtc(2025, 10, 1, 9, 0),
        createdAt: istDateToUtc(2025, 10, 1, 9, 0),
      },
    });
    await prisma.admin.upsert({
      where: { userId: user.id },
      update: {
        role: s.role,
        canViewPrices: s.canViewPrices,
        contactEmail: s.email,
        contactPhone: s.phone,
        whatsappOperationsNumber: s.whatsapp ?? s.phone,
        emergencyNumber: s.emergency ?? s.phone,
      },
      create: {
        userId: user.id,
        role: s.role,
        canViewPrices: s.canViewPrices,
        contactEmail: s.email,
        contactPhone: s.phone,
        whatsappOperationsNumber: s.whatsapp ?? s.phone,
        emergencyNumber: s.emergency ?? s.phone,
        createdAt: istDateToUtc(2025, 10, 1, 9, 0),
      },
    });
    for (const rc of s.regionCodes) {
      const reg = regionMap.get(rc);
      if (reg) {
        await prisma.adminRegion.upsert({
          where: { adminId_regionId: { adminId: user.id, regionId: reg.id } },
          update: {},
          create: { adminId: user.id, regionId: reg.id },
        });
      }
    }
    if (s.zoneName) {
      await prisma.adminZone.upsert({
        where: { id: detUuid(`zone:${s.email}`) },
        update: { name: s.zoneName, address: s.zoneAddress, phone: s.phone, status: 'ACTIVE' },
        create: {
          id: detUuid(`zone:${s.email}`),
          adminId: user.id,
          name: s.zoneName,
          address: s.zoneAddress,
          phone: s.phone,
          status: 'ACTIVE',
        },
      });
    }
    if (s.isDeactivated) {
      await prisma.adminStatusAudit.upsert({
        where: { id: detUuid(`audit:${s.email}:deactivated`) },
        update: {},
        create: {
          id: detUuid(`audit:${s.email}:deactivated`),
          adminId: user.id,
          changedByAdminId: superAdmin.userId,
          previousStatus: UserStatus.ACTIVE,
          newStatus: UserStatus.DEACTIVATED,
          deactivationReason: 'Relocated outside Kerala operations territory',
          createdAt: istDateToUtc(2026, 7, 14, 16, 30),
        },
      });
    } else if (!staffByRole.has(s.role)) {
      staffByRole.set(s.role, { userId: user.id, fullName: s.fullName, role: s.role });
    }
  }

  const opsExecId = staffByRole.get('OPERATIONS_EXECUTIVE')!.userId;
  const accountsId = staffByRole.get('ACCOUNTS')!.userId;
  const leadHeadId = staffByRole.get('LEAD_HEAD')!.userId;
  const hrAdminId = staffByRole.get('HR')!.userId;

  // 3. Driver Payout Charts (legacy + active)
  await prisma.driverPayoutChart.upsert({
    where: { id: detUuid('driver-chart:legacy-2025') },
    update: {},
    create: {
      id: detUuid('driver-chart:legacy-2025'),
      name: '2025 Inaugural Kerala Payout Chart',
      isActive: false,
      effectiveFrom: istDateToUtc(2025, 10, 1, 0, 0),
      createdAt: istDateToUtc(2025, 10, 1, 0, 0),
      bands: {
        create: [
          { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 300, afterEightRate: 380 },
          { minDistanceKm: 10, maxDistanceKm: 25, standardRate: 500, afterEightRate: 600 },
          { minDistanceKm: 25, maxDistanceKm: null, standardRate: 850, afterEightRate: 1000 },
        ],
      },
    },
  });

  // 4. B2C Packages
  const b2cPackages: Array<{ id: string; name: string; fixedPrice: number; includedKm: number; extraKmRate: number }> = [];
  for (const pkg of B2C_PACKAGE_SEEDS) {
    const id = detUuid(`b2c-pkg:${pkg.name}`);
    await prisma.b2CPackage.upsert({
      where: { id },
      update: {
        fixedPrice: pkg.fixedPrice,
        includedKm: pkg.includedKm,
        extraKmRate: pkg.extraKmRate,
        includedWaitingMinutes: pkg.includedWaitingMinutes,
        excessWaitingRatePerMin: pkg.excessWaitingRatePerMin,
        isActive: true,
      },
      create: {
        id,
        name: pkg.name,
        description: pkg.description,
        fixedPrice: pkg.fixedPrice,
        includedKm: pkg.includedKm,
        extraKmRate: pkg.extraKmRate,
        includedWaitingMinutes: pkg.includedWaitingMinutes,
        excessWaitingRatePerMin: pkg.excessWaitingRatePerMin,
        isActive: true,
        createdAt: istDateToUtc(2025, 10, 15, 10, 0),
      },
    });
    b2cPackages.push({ id, name: pkg.name, fixedPrice: pkg.fixedPrice, includedKm: pkg.includedKm, extraKmRate: pkg.extraKmRate });
  }

  // 5. Existing company + 6 new B2B companies + vehicles + charts + login logs
  const existingCompany = await prisma.company.findFirst({
    include: { user: true, vehicles: true },
  });
  if (existingCompany) {
    for (const rc of ['KOCHI', 'ANGAMALY']) {
      const reg = regionMap.get(rc);
      if (reg) {
        await prisma.companyRegion.upsert({
          where: { companyId_regionId: { companyId: existingCompany.id, regionId: reg.id } },
          update: {},
          create: { companyId: existingCompany.id, regionId: reg.id },
        });
      }
    }
  }

  interface HydratedCompany {
    key: string;
    id: string;
    userId: string;
    name: string;
    contactPerson: string;
    phone: string;
    driverSplitPercent: number;
    companySplitPercent: number;
    isActive: boolean;
    isSuspended: boolean;
    mustChangePassword: boolean;
    creditLimit: number;
    regionCodes: string[];
    pricingMode: ClientPricingMode;
    bands: Array<{ min: number; max: number | null; base: number; rate: number }>;
    vehicles: Array<{ id: string; makeAndModel: string; registrationNumber: string }>;
    isPreExisting: boolean;
  }

  const hydratedCompanies: HydratedCompany[] = [];
  if (existingCompany) {
    hydratedCompanies.push({
      key: 'VENK',
      id: existingCompany.id,
      userId: existingCompany.userId,
      name: existingCompany.companyName,
      contactPerson: existingCompany.contactPerson,
      phone: existingCompany.user.phone ?? '+919745106146',
      driverSplitPercent: Number(existingCompany.driverSplitPercent),
      companySplitPercent: Number(existingCompany.companySplitPercent),
      isActive: existingCompany.isActive,
      isSuspended: existingCompany.isSuspended,
      mustChangePassword: existingCompany.mustChangePassword,
      creditLimit: 2200000,
      regionCodes: ['KOCHI', 'ANGAMALY'],
      pricingMode: ClientPricingMode.EXCESS_KM,
      bands: DEFAULT_BANDS,
      vehicles: existingCompany.vehicles.map((v) => ({ id: v.id, makeAndModel: v.makeAndModel, registrationNumber: v.registrationNumber })),
      isPreExisting: true,
    });
  }

  const companySeedMap = new Map<string, CompanySeed>(PROD_COMPANIES.map((c) => [c.key, c]));

  for (const c of PROD_COMPANIES) {
    const userStatus = c.mustChangePassword
      ? UserStatus.PENDING_VERIFICATION
      : c.isSuspended
        ? UserStatus.SUSPENDED
        : UserStatus.ACTIVE;

    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { fullName: c.contactPerson, phone: c.phone, status: userStatus },
      create: {
        email: c.email,
        fullName: c.contactPerson,
        phone: c.phone,
        passwordHash: companyHash,
        status: userStatus,
        emailVerifiedAt: c.mustChangePassword ? null : istDateToUtc(2025, 10, 2, 11, 0),
        createdAt: istDateToUtc(2025, 10, 2, 11, 0),
      },
    });

    const comp = await prisma.company.upsert({
      where: { userId: user.id },
      update: {
        companyName: c.companyName,
        contactPerson: c.contactPerson,
        address: c.address,
        notes: c.notes,
        driverSplitPercent: c.driverSplitPercent,
        companySplitPercent: c.companySplitPercent,
        isActive: c.isActive,
        isSuspended: c.isSuspended,
        mustChangePassword: c.mustChangePassword,
      },
      create: {
        userId: user.id,
        companyName: c.companyName,
        contactPerson: c.contactPerson,
        address: c.address,
        notes: c.notes,
        driverSplitPercent: c.driverSplitPercent,
        companySplitPercent: c.companySplitPercent,
        isActive: c.isActive,
        isSuspended: c.isSuspended,
        mustChangePassword: c.mustChangePassword,
        createdAt: istDateToUtc(2025, 10, 2, 11, 0),
      },
    });

    for (const rc of c.regionCodes) {
      const reg = regionMap.get(rc);
      if (reg) {
        await prisma.companyRegion.upsert({
          where: { companyId_regionId: { companyId: comp.id, regionId: reg.id } },
          update: {},
          create: { companyId: comp.id, regionId: reg.id },
        });
      }
    }

    const vehicles: Array<{ id: string; makeAndModel: string; registrationNumber: string }> = [];
    for (const v of c.vehicles) {
      const veh = await prisma.companyVehicle.upsert({
        where: { registrationNumber: v.registrationNumber },
        update: {
          companyId: comp.id,
          makeAndModel: v.makeAndModel,
          transmission: v.transmission,
          fuelType: v.fuelType,
          vehicleType: v.vehicleType,
          isAvailable: true,
        },
        create: {
          companyId: comp.id,
          makeAndModel: v.makeAndModel,
          registrationNumber: v.registrationNumber,
          transmission: v.transmission,
          fuelType: v.fuelType,
          vehicleType: v.vehicleType,
          isAvailable: true,
        },
      });
      vehicles.push({ id: veh.id, makeAndModel: veh.makeAndModel, registrationNumber: veh.registrationNumber });
    }

    if (c.chartName && c.bands) {
      await prisma.clientPriceChart.upsert({
        where: { id: detUuid(`client-chart:${c.key}`) },
        update: {
          name: c.chartName,
          companyId: comp.id,
          pricingMode: c.pricingMode,
          isActive: true,
          isDefault: false,
        },
        create: {
          id: detUuid(`client-chart:${c.key}`),
          name: c.chartName,
          companyId: comp.id,
          pricingMode: c.pricingMode,
          isActive: true,
          isDefault: false,
          effectiveFrom: istDateToUtc(2025, 10, 1, 0, 0),
          bands: {
            create: c.bands.map((b) => ({
              minDistanceKm: b.min,
              maxDistanceKm: b.max,
              baseFare: b.base,
              ratePerKm: b.rate,
            })),
          },
        },
      });
    }

    if (c.isActive) {
      const passkeyId = detUuid(`passkey:${c.key}`);
      await prisma.companyPasskey.upsert({
        where: { id: passkeyId },
        update: {},
        create: {
          id: passkeyId,
          companyId: comp.id,
          credentialId: `cred-${c.key.toLowerCase()}-macbook-touchid`,
          publicKey: Buffer.from(`seed-public-key-${c.key}`),
          counter: BigInt(12),
          deviceName: 'MacBook Pro Touch ID',
          deviceType: 'platform',
          backedUp: true,
          transports: ['internal'],
          lastUsedAt: istDateToUtc(2026, 11, 27, 10, 15),
        },
      });
      await prisma.companyLoginLog.createMany({
        data: [
          {
            id: detUuid(`clogin:${c.key}:1`),
            companyId: comp.id,
            loginMethod: CompanyLoginMethod.TEMPORARY_SETUP,
            serverTimestamp: istDateToUtc(2025, 10, 3, 10, 5),
            ipAddress: '103.160.28.14',
            userAgent: 'Mozilla/5.0 Chrome/130.0',
          },
          {
            id: detUuid(`clogin:${c.key}:2`),
            companyId: comp.id,
            loginMethod: CompanyLoginMethod.PASSKEY,
            passkeyId,
            serverTimestamp: istDateToUtc(2026, 11, 27, 10, 15),
            ipAddress: '103.160.28.14',
            userAgent: 'Mozilla/5.0 Chrome/131.0',
          },
        ],
        skipDuplicates: true,
      });
    }

    hydratedCompanies.push({
      key: c.key,
      id: comp.id,
      userId: user.id,
      name: c.companyName,
      contactPerson: c.contactPerson,
      phone: c.phone,
      driverSplitPercent: c.driverSplitPercent,
      companySplitPercent: c.companySplitPercent,
      isActive: c.isActive,
      isSuspended: c.isSuspended,
      mustChangePassword: c.mustChangePassword,
      creditLimit: c.creditLimit,
      regionCodes: c.regionCodes,
      pricingMode: c.pricingMode,
      bands: c.bands ?? DEFAULT_BANDS,
      vehicles,
      isPreExisting: false,
    });
  }

  // 6. Drivers (backfill addresses on existing 3 + create 14 new drivers)
  const existingDrivers = await prisma.driver.findMany({ include: { user: true } });
  const existingAddresses: Record<string, { house: string; line: string; dist: string; pin: string }> = {
    'DRV-6C1251ED': { house: 'Tharavadu Villa', line: 'NH-47 Bypass, Angamaly South', dist: 'Ernakulam', pin: '683572' },
    'DRV-VENK0002': { house: 'Menon Bhavan', line: 'Bank Junction, Aluva East', dist: 'Ernakulam', pin: '683101' },
    'DRV-VENK0003': { house: 'Nair Nivas', line: 'Temple Road, Karayamparambu', dist: 'Ernakulam', pin: '683576' },
  };
  for (const ed of existingDrivers) {
    const addr = existingAddresses[ed.driverCode];
    if (addr) {
      await prisma.driverAddress.upsert({
        where: { driverId: ed.id },
        update: {},
        create: {
          driverId: ed.id,
          sameAsPermanent: true,
          permHouseName: addr.house,
          permAddressLine: addr.line,
          permDistrict: addr.dist,
          permState: 'Kerala',
          permPinCode: addr.pin,
          currHouseName: addr.house,
          currAddressLine: addr.line,
          currDistrict: addr.dist,
          currState: 'Kerala',
          currPinCode: addr.pin,
        },
      });
    }
  }

  interface HydratedDriver {
    id: string;
    userId: string;
    driverCode: string;
    fullName: string;
    phone: string;
    driverType: DriverType;
    monthlySalary: number | null;
    status: DriverStatus;
    regionCodes: string[];
  }

  const hydratedDrivers: HydratedDriver[] = existingDrivers.map((d) => ({
    id: d.id,
    userId: d.userId,
    driverCode: d.driverCode,
    fullName: d.user.fullName ?? d.driverCode,
    phone: d.user.phone ?? '+919800000000',
    driverType: d.driverType,
    monthlySalary: d.monthlySalary ? Number(d.monthlySalary) : d.driverType === DriverType.SALARIED ? 25000 : null,
    status: d.status,
    regionCodes: ['ANGAMALY', 'KOCHI'],
  }));

  for (const d of PROD_DRIVERS) {
    const userStatus =
      d.status === 'SUSPENDED'
        ? UserStatus.SUSPENDED
        : d.status === 'ACTIVE'
          ? UserStatus.ACTIVE
          : UserStatus.PENDING_VERIFICATION;

    const user = await prisma.user.upsert({
      where: { email: d.email },
      update: { fullName: d.fullName, phone: d.phone, status: userStatus },
      create: {
        email: d.email,
        fullName: d.fullName,
        phone: d.phone,
        passwordHash: driverHash,
        status: userStatus,
        emailVerifiedAt: d.status === 'ACTIVE' ? istDateToUtc(2025, 10, 5, 9, 30) : null,
        createdAt: istDateToUtc(2025, 10, 5, 9, 30),
      },
    });

    const primaryRegion = regionMap.get(d.primaryRegionCode)!;
    const drv = await prisma.driver.upsert({
      where: { driverCode: d.driverCode },
      update: {
        zone: d.zone,
        regionId: primaryRegion.id,
        vehicleTypes: d.vehicleTypes,
        fuelTypes: d.fuelTypes,
        gearTypes: d.gearTypes,
        driverType: d.driverType,
        monthlySalary: d.monthlySalary ?? null,
        status: d.status as DriverStatus,
        verificationStage: d.verificationStage as DriverVerificationStage,
        isOnline: d.status === 'ACTIVE',
      },
      create: {
        userId: user.id,
        driverCode: d.driverCode,
        zone: d.zone,
        regionId: primaryRegion.id,
        vehicleTypes: d.vehicleTypes,
        fuelTypes: d.fuelTypes,
        gearTypes: d.gearTypes,
        driverType: d.driverType,
        monthlySalary: d.monthlySalary ?? null,
        status: d.status as DriverStatus,
        verificationStage: d.verificationStage as DriverVerificationStage,
        isOnline: d.status === 'ACTIVE',
        lastSeenAt: istDateToUtc(2026, 11, 28, 14, 15),
        createdAt: istDateToUtc(2025, 10, 5, 9, 30),
      },
    });

    for (const rc of d.regionCodes) {
      const reg = regionMap.get(rc);
      if (reg) {
        await prisma.driverRegion.upsert({
          where: { driverId_regionId: { driverId: drv.id, regionId: reg.id } },
          update: {},
          create: { driverId: drv.id, regionId: reg.id },
        });
      }
    }

    await prisma.driverAddress.upsert({
      where: { driverId: drv.id },
      update: {},
      create: {
        driverId: drv.id,
        sameAsPermanent: true,
        permHouseName: d.houseName,
        permAddressLine: d.street,
        permDistrict: d.district,
        permState: 'Kerala',
        permPinCode: d.pinCode,
        currHouseName: d.houseName,
        currAddressLine: d.street,
        currDistrict: d.district,
        currState: 'Kerala',
        currPinCode: d.pinCode,
      },
    });

    await prisma.driverBankAccount.upsert({
      where: { driverId: drv.id },
      update: {
        accountHolderName: d.fullName,
        accountNumber: `4091000088${d.accountLast4}`,
        ifscCode: d.ifscCode,
        bankName: d.bankName,
        verificationStatus: d.bankStatus as DriverBankVerificationStatus,
      },
      create: {
        driverId: drv.id,
        accountHolderName: d.fullName,
        accountNumber: `4091000088${d.accountLast4}`,
        ifscCode: d.ifscCode,
        bankName: d.bankName,
        verificationStatus: d.bankStatus as DriverBankVerificationStatus,
        rejectedFields: d.bankStatus === 'REJECTED' ? ['ifscCode'] : [],
        rejectionReason: d.bankStatus === 'REJECTED' ? 'IFSC code does not match passbook branch' : null,
        fieldRejectionReasons:
          d.bankStatus === 'REJECTED' ? { ifscCode: 'Verify 11-character IFSC from passbook front page' } : Prisma.JsonNull,
        reviewedAt: d.bankStatus === 'APPROVED' || d.bankStatus === 'REJECTED' ? istDateToUtc(2026, 11, 15, 11, 0) : null,
      },
    });

    const docSpecs: Array<{ type: DriverDocumentType; side: DriverDocumentSide }> = [
      { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
      { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
      { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
      { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
      { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
      { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
      { type: DriverDocumentType.PASSBOOK, side: DriverDocumentSide.SINGLE },
    ];
    for (const spec of docSpecs) {
      const docStatus =
        d.status === 'ACTIVE' || d.status === 'SUSPENDED'
          ? DriverDocumentStatus.APPROVED
          : d.verificationStage === 'DOCUMENTS_VERIFIED'
            ? DriverDocumentStatus.APPROVED
            : spec.type === DriverDocumentType.PCC && d.status === 'PENDING_ONBOARDING'
              ? DriverDocumentStatus.REJECTED
              : DriverDocumentStatus.PENDING_REVIEW;
      await prisma.driverDocument.upsert({
        where: { driverId_documentType_side: { driverId: drv.id, documentType: spec.type, side: spec.side } },
        update: {},
        create: {
          driverId: drv.id,
          documentType: spec.type,
          side: spec.side,
          objectKey: `driver-docs/${d.driverCode.toLowerCase()}/${spec.type.toLowerCase()}-${spec.side.toLowerCase()}.jpg`,
          originalFileName: `${spec.type.toLowerCase()}_${spec.side.toLowerCase()}.jpg`,
          contentType: 'image/jpeg',
          sizeBytes: 248000,
          status: docStatus,
          submittedAt: istDateToUtc(2026, 11, 10, 10, 0),
          reviewedAt: docStatus === DriverDocumentStatus.APPROVED || docStatus === DriverDocumentStatus.REJECTED ? istDateToUtc(2026, 11, 12, 15, 0) : null,
          rejectionReason: docStatus === DriverDocumentStatus.REJECTED ? 'PCC certificate expired; upload latest police clearance' : null,
        },
      });
    }

    if (d.status === 'ACTIVE') {
      await prisma.driverDevice.upsert({
        where: { fcmToken: `fcm-prod-seed-${d.driverCode.toLowerCase()}` },
        update: { isActive: true, lastSeen: istDateToUtc(2026, 11, 28, 14, 0) },
        create: {
          driverId: drv.id,
          fcmToken: `fcm-prod-seed-${d.driverCode.toLowerCase()}`,
          platform: DriverDevicePlatform.ANDROID,
          isActive: true,
          lastSeen: istDateToUtc(2026, 11, 28, 14, 0),
        },
      });
    }

    hydratedDrivers.push({
      id: drv.id,
      userId: user.id,
      driverCode: d.driverCode,
      fullName: d.fullName,
      phone: d.phone,
      driverType: d.driverType,
      monthlySalary: d.monthlySalary ?? null,
      status: d.status as DriverStatus,
      regionCodes: d.regionCodes,
    });
  }

  const activeDrivers = hydratedDrivers.filter((d) => d.status === DriverStatus.ACTIVE);
  const activeB2bCompanies = hydratedCompanies.filter((c) => c.isActive && !c.isSuspended);

  // 7. Generate 14 months of historical orders & trips (2025-10 through 2026-11)
  interface SeededTripSummary {
    tripId: string;
    tripCode: string;
    orderId: string | null;
    companyKey: string | null;
    companyId: string | null;
    companyName: string;
    monthKey: string;
    driverId: string;
    driverName: string;
    driverCode: string;
    driverType: DriverType;
    driverSplitPercent: number;
    companySplitPercent: number;
    tripAmount: number;
    driverShare: number;
    companyShare: number;
    expenseAmount: number;
    expensesJson: Array<{ type: string; amount: number }>;
    completedAt: Date;
    isB2c: boolean;
    isPreExistingCompany: boolean;
    payoutHold: boolean;
  }

  const completedSummaries: SeededTripSummary[] = [];
  const openReservedByCompany = new Map<string, number>();

  const existingCheck = await prisma.order.findUnique({ where: { code: 'ORD-2510-0001' } });
  if (!existingCheck) {
    console.log('Seeding 14 months of production orders, trips, financials, and audit logs...');

    const pendingLogs: Prisma.TripActivityLogCreateManyInput[] = [];
    const pendingReviews: Prisma.DriverReviewCreateManyInput[] = [];
    const pendingExpenses: Prisma.TripExpenseCreateManyInput[] = [];
    const pendingConcerns: Prisma.ConcernCreateManyInput[] = [];

    let globalSeq = 0;

    for (const m of MONTHS_14) {
      // Scale volume naturally from 18 trips in Oct 2025 up to 34 trips in Nov 2026 (~360 total)
      const monthIdx = MONTHS_14.indexOf(m);
      const tripsInMonth = 18 + Math.floor(monthIdx * 1.2);
      const isLastMonth = m.key === '2026-11';

      for (let i = 1; i <= tripsInMonth; i++) {
        globalSeq++;
        const day = isLastMonth
          ? Math.min(27, Math.max(1, Math.floor((i * 27) / tripsInMonth)))
          : Math.min(m.days, Math.max(1, Math.floor((i * m.days) / tripsInMonth)));
        const hourIst = i % 5 === 0 ? 20 + (i % 2) : 8 + ((i * 3) % 11);
        const minuteIst = (i * 17) % 60;
        const scheduledAt = istDateToUtc(m.year, m.month, day, hourIst, minuteIst);
        const startedAt = new Date(scheduledAt.getTime() + 8 * 60_000);

        const route = PROD_ROUTES[(globalSeq + monthIdx) % PROD_ROUTES.length];
        const reg = regionMap.get(route.regionCode)!;
        const isNight = hourIst >= 20 || hourIst < 6;

        // Entity & Category distribution
        const isB2c = globalSeq % 8 === 0;
        const categories: TripCategory[] = [
          TripCategory.DELIVERY,
          TripCategory.DELIVERY,
          TripCategory.DELIVERY,
          TripCategory.RETURN,
          TripCategory.VEHICLE_CHANGE,
          TripCategory.OTHER_WORKS,
        ];
        const category = isB2c ? TripCategory.B2C : categories[globalSeq % categories.length];

        // Pick company (skip suspended Kottayam after Sep 2026, skip pending Periyar)
        const eligibleCompanies = activeB2bCompanies.filter((c) => {
          if (c.isPreExisting && (m.key === '2026-09' || m.key === '2026-10' || m.key === '2026-11')) {
            return false; // avoid modifying existing Venkidesh statements for Sep-Nov 2026
          }
          return true;
        });
        const comp = isB2c ? null : eligibleCompanies[(globalSeq + i) % eligibleCompanies.length];
        const vehPrimary = comp ? comp.vehicles[globalSeq % comp.vehicles.length] : null;
        const vehSecondary =
          comp && category === TripCategory.VEHICLE_CHANGE && comp.vehicles.length > 1
            ? comp.vehicles[(globalSeq + 1) % comp.vehicles.length]
            : null;

        // Match an active driver in that region if available
        const regionDrivers = activeDrivers.filter((d) => d.regionCodes.includes(route.regionCode));
        const drv = (regionDrivers.length > 0 ? regionDrivers : activeDrivers)[globalSeq % (regionDrivers.length > 0 ? regionDrivers : activeDrivers).length];

        const distKm = round2(route.distanceKm + ((globalSeq % 5) - 2) * 0.6);
        const durationMin = Math.max(18, Math.round(route.etaMinutes + (globalSeq % 7) - 2));
        const completedAt = new Date(startedAt.getTime() + durationMin * 60_000);

        const clientFare = isB2c
          ? b2cPackages[globalSeq % b2cPackages.length].fixedPrice
          : computeClientFare(comp!.bands, comp!.pricingMode, distKm);

        const driverSplit = comp ? comp.driverSplitPercent : 75;
        const companySplit = comp ? comp.companySplitPercent : 25;
        const payout = computeDriverPayout(distKm, isNight, drv.driverType, clientFare);
        const companyShare = round2(clientFare - payout.calculatedAmount);

        const orderCode = `ORD-${m.code}-${String(i).padStart(4, '0')}`;
        const tripCode = `TRP-${m.code}-${String(i).padStart(4, '0')}`;

        // Special historical edge cases (cancelled / rejected / reassigned / missed / backdated / discrepancy)
        const isCancelledOrder = !isB2c && globalSeq % 29 === 0;
        const isRejectedOrder = !isB2c && !isCancelledOrder && globalSeq % 37 === 0;
        const isBackdated = !isB2c && !isCancelledOrder && !isRejectedOrder && globalSeq % 41 === 0;
        const isReassigned = !isCancelledOrder && !isRejectedOrder && globalSeq % 23 === 0;
        const isMissedOrFailed = !isCancelledOrder && !isRejectedOrder && !isBackdated && globalSeq % 53 === 0;
        const isDiscrepancyResolved =
          !isCancelledOrder && !isRejectedOrder && !isMissedOrFailed && globalSeq % 31 === 0;

        const orderId = isB2c && globalSeq % 16 === 0 ? null : detUuid(`order:${orderCode}`);

        if (orderId) {
          const orderStatus = isCancelledOrder
            ? OrderStatus.CANCELLED
            : isRejectedOrder
              ? OrderStatus.REJECTED
              : OrderStatus.COMPLETED;

          await prisma.order.create({
            data: {
              id: orderId,
              code: orderCode,
              status: orderStatus,
              source: globalSeq % 9 === 0 ? OrderSource.PHONE_WHATSAPP : OrderSource.B2B_PORTAL,
              companyId: comp?.id ?? null,
              entityType: isB2c ? TripEntityType.B2C : TripEntityType.B2B,
              category,
              b2cType: isB2c ? (globalSeq % 16 === 0 ? B2cTripType.ROUND_TRIP : B2cTripType.ONE_WAY) : null,
              otpRequired: category !== TripCategory.OTHER_WORKS || globalSeq % 2 === 0,
              yardRuleRequired: category !== TripCategory.OTHER_WORKS || globalSeq % 3 !== 0,
              workType:
                category === TripCategory.OTHER_WORKS
                  ? ['Yard Shifting', 'RTO Inspection', 'Service Center Drop', 'Showroom Transfer'][globalSeq % 4]
                  : null,
              notes: `${route.shortLabel} scheduled fleet movement`,
              deliveryOtp: String(100000 + ((globalSeq * 7919) % 899999)),
              yardReceiverOtp:
                category === TripCategory.RETURN || category === TripCategory.VEHICLE_CHANGE
                  ? String(200000 + ((globalSeq * 3571) % 799999))
                  : null,
              b2cLinkOtp: isB2c ? String(300000 + ((globalSeq * 4211) % 699999)) : null,
              pickupRegionId: reg.id,
              createdAt: new Date(scheduledAt.getTime() - 4 * 3600_000),
              updatedAt: completedAt,
              route: {
                create: {
                  pickupAddress: route.pickupAddress,
                  pickupLatitude: route.pickupLat,
                  pickupLongitude: route.pickupLng,
                  dropAddress: route.dropAddress,
                  dropLatitude: route.dropLat,
                  dropLongitude: route.dropLng,
                  scheduledAt,
                  distanceKm: distKm,
                  etaMinutes: route.etaMinutes,
                },
              },
              vehicleRequirement: {
                create: {
                  vehicleId: vehPrimary?.id ?? null,
                  secondaryVehicleId: vehSecondary?.id ?? null,
                  vehicleNeeded: vehPrimary?.makeAndModel ?? 'Sedan / Hatchback',
                  automatic: globalSeq % 3 === 0,
                  isElectric: comp?.key === 'COEV',
                },
              },
              contact: {
                create: {
                  contactName: comp ? comp.contactPerson : B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].name,
                  contactPhone: comp ? comp.phone : B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].phone,
                },
              },
              fare: {
                create: {
                  amount: isCancelledOrder || isRejectedOrder ? null : clientFare,
                  estimatedAmount: clientFare,
                  fareConfirmedAt: isCancelledOrder || isRejectedOrder ? null : completedAt,
                  fareConfirmedBy: isCancelledOrder || isRejectedOrder ? null : accountsId,
                },
              },
              ...(isCancelledOrder
                ? {
                    cancellation: {
                      create: {
                        cancellationFee: 150,
                        cancellationReason: 'Client postponed vehicle delivery to next week',
                        cancelledAt: new Date(scheduledAt.getTime() - 45 * 60_000),
                        cancelledBy: 'COMPANY',
                      },
                    },
                  }
                : {}),
              ...(isRejectedOrder
                ? {
                    rejection: {
                      create: {
                        rejectionReason: 'No automatic-transmission EV certified driver free in slot',
                        rejectionNotedAt: new Date(scheduledAt.getTime() - 2 * 3600_000),
                      },
                    },
                  }
                : {}),
            },
          });
        }

        if (isCancelledOrder || isRejectedOrder) continue;

        const tripId = detUuid(`trip:${tripCode}`);
        const startOdo = 14200 + (globalSeq * 37) % 45000;
        const odoDelta = isDiscrepancyResolved ? round2(distKm * 1.24) : distKm;
        const endOdo = round2(startOdo + odoDelta);
        const gpsDist = round2(distKm * 0.98);
        const discrepancyPct = round2((Math.abs(odoDelta - gpsDist) / Math.max(1, gpsDist)) * 100);

        const tripStatus = isMissedOrFailed
          ? globalSeq % 2 === 0
            ? TripStatus.MISSED
            : TripStatus.FAILED
          : TripStatus.CLOSED;

        const isOlderSettledMonth = m.key !== '2026-11';
        const payoutStatus =
          tripStatus !== TripStatus.CLOSED
            ? TripPayoutStatus.NONE
            : isOlderSettledMonth
              ? TripPayoutStatus.SETTLED
              : TripPayoutStatus.CREDITED;

        const vehiclePhotosJson = {
          front: `trip-evidence/${m.code}/${tripCode}-start-front.jpg`,
          back: `trip-evidence/${m.code}/${tripCode}-start-back.jpg`,
          left: `trip-evidence/${m.code}/${tripCode}-start-left.jpg`,
          right: `trip-evidence/${m.code}/${tripCode}-start-right.jpg`,
        };
        const closePhotosJson =
          category !== TripCategory.OTHER_WORKS
            ? {
                front: `trip-evidence/${m.code}/${tripCode}-close-front.jpg`,
                back: `trip-evidence/${m.code}/${tripCode}-close-back.jpg`,
                left: `trip-evidence/${m.code}/${tripCode}-close-left.jpg`,
                right: `trip-evidence/${m.code}/${tripCode}-close-right.jpg`,
              }
            : null;

        await prisma.trip.create({
          data: {
            id: tripId,
            code: tripCode,
            orderId,
            driverId: drv.id,
            status: tripStatus,
            entityType: isB2c ? TripEntityType.B2C : TripEntityType.B2B,
            category,
            b2cType: isB2c ? (globalSeq % 16 === 0 ? B2cTripType.ROUND_TRIP : B2cTripType.ONE_WAY) : null,
            otpRequired: category !== TripCategory.OTHER_WORKS || globalSeq % 2 === 0,
            scheduledAt,
            company: comp ? comp.name : `${B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].name} (B2C)`,
            notes: `${route.shortLabel} — ${category}`,
            pickupRegionId: reg.id,
            isBackdated,
            manualEvidence: isBackdated,
            creatorAdminId: isBackdated || isB2c ? opsExecId : null,
            backdatedApprovedById: isBackdated ? superAdmin.userId : null,
            backdatedJustification: isBackdated ? 'Night highway GSM dead-zone; manual logbook verified' : null,
            createdAt: new Date(scheduledAt.getTime() - 2 * 3600_000),
            updatedAt: completedAt,
            route: {
              create: {
                pickupLatitude: route.pickupLat,
                pickupLongitude: route.pickupLng,
                destinationLatitude: route.dropLat,
                destinationLongitude: route.dropLng,
                pickupAddress: route.pickupAddress,
                dropAddress: route.dropAddress,
                routeShortLabel: route.shortLabel,
                vehicleNeeded: vehPrimary?.makeAndModel ?? 'Sedan',
                distanceKm: distKm,
                etaMinutes: route.etaMinutes,
              },
            },
            contact: {
              create: {
                contactName: comp ? comp.contactPerson : B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].name,
                contactPhone: comp ? comp.phone : B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].phone,
                contactCompanyLabel: comp ? comp.name : 'HireD Retail B2C',
              },
            },
            execution: {
              create: {
                startSelfiePath: `trip-start-selfies/${drv.id}/${tripId}/start.jpg`,
                closeSelfiePath: tripStatus === TripStatus.CLOSED ? `trip-close-selfies/${drv.id}/${tripId}/close.jpg` : null,
                dropOtp: String(100000 + ((globalSeq * 7919) % 899999)),
                yardReceiverOtp:
                  category === TripCategory.RETURN || category === TripCategory.VEHICLE_CHANGE
                    ? String(200000 + ((globalSeq * 3571) % 799999))
                    : null,
                b2cLinkOtp: isB2c ? String(300000 + ((globalSeq * 4211) % 699999)) : null,
                startOdometerReading: tripStatus === TripStatus.CLOSED ? startOdo : null,
                startOdometerPhotoPath: tripStatus === TripStatus.CLOSED ? `trip-evidence/${m.code}/${tripCode}-odo-start.jpg` : null,
                endOdometerReading: tripStatus === TripStatus.CLOSED ? endOdo : null,
                endOdometerPhotoPath: tripStatus === TripStatus.CLOSED ? `trip-evidence/${m.code}/${tripCode}-odo-end.jpg` : null,
                odometerDistanceKm: tripStatus === TripStatus.CLOSED ? odoDelta : null,
                gpsDistanceKm: tripStatus === TripStatus.CLOSED ? gpsDist : null,
                discrepancyPercent: tripStatus === TripStatus.CLOSED ? discrepancyPct : null,
                driverExplanation: isDiscrepancyResolved ? 'Highway diversion at Edappally flyover added 3 km.' : null,
                vehiclePhotos: vehiclePhotosJson,
                secondaryVehiclePhotos: vehSecondary ? vehiclePhotosJson : Prisma.JsonNull,
                closeVehiclePhotos: closePhotosJson ?? Prisma.JsonNull,
                handoverChecklist: { spareTyre: true, toolkit: true, rcBook: true, insuranceValid: true },
                startLatitude: route.pickupLat,
                startLongitude: route.pickupLng,
                endLatitude: tripStatus === TripStatus.CLOSED ? route.dropLat : null,
                endLongitude: tripStatus === TripStatus.CLOSED ? route.dropLng : null,
                startedAt: tripStatus === TripStatus.CLOSED ? startedAt : null,
                completedAt: tripStatus === TripStatus.CLOSED ? completedAt : null,
                endedAt: tripStatus === TripStatus.CLOSED ? completedAt : null,
              },
            },
            closure: {
              create: {
                outcome:
                  tripStatus === TripStatus.CLOSED
                    ? isBackdated
                      ? TripOutcome.CLOSED_BY_ADMIN
                      : TripOutcome.COMPLETED
                    : tripStatus === TripStatus.MISSED
                      ? TripOutcome.MISSED
                      : TripOutcome.FAILED,
                closedBy: tripStatus === TripStatus.CLOSED ? (isBackdated ? TripClosedBy.ADMIN : TripClosedBy.DRIVER) : TripClosedBy.NONE,
                closureNote: tripStatus === TripStatus.CLOSED ? 'Handover completed with verified OTP' : 'Driver reported breakdown before pickup',
                closureNotedAt: completedAt,
              },
            },
            commercial: {
              create: {
                tripAmount: tripStatus === TripStatus.CLOSED ? clientFare : 0,
                driverSplitPercent: driverSplit,
                companySplitPercent: companySplit,
                companyShareAmount: tripStatus === TripStatus.CLOSED ? companyShare : 0,
                walletCreditAmount: tripStatus === TripStatus.CLOSED ? payout.calculatedAmount : 0,
                payoutStatus,
                payoutHoldStatus: isDiscrepancyResolved ? TripPayoutHoldStatus.APPROVED : TripPayoutHoldStatus.NONE,
                appliedDriverType: drv.driverType,
                payoutCreditedAt: tripStatus === TripStatus.CLOSED ? completedAt : null,
                settledPayoutAt: payoutStatus === TripPayoutStatus.SETTLED ? istDateToUtc(m.year, m.month, Math.min(m.days, 28), 18, 0) : null,
              },
            },
            ...(tripStatus === TripStatus.CLOSED
              ? {
                  odometerVerification: {
                    create: {
                      startOdometerReading: startOdo,
                      startOdometerPhotoKey: `trip-evidence/${m.code}/${tripCode}-odo-start.jpg`,
                      endOdometerReading: endOdo,
                      endOdometerPhotoKey: `trip-evidence/${m.code}/${tripCode}-odo-end.jpg`,
                      odometerDistanceKm: odoDelta,
                      gpsDistanceKm: gpsDist,
                      discrepancyPercent: discrepancyPct,
                      isDiscrepancyHeld: isDiscrepancyResolved,
                      driverExplanation: isDiscrepancyResolved ? 'NH-66 flyover detour confirmed by Toll receipt.' : null,
                      resolvedById: isDiscrepancyResolved ? existingAdmin.userId : null,
                      resolutionNote: isDiscrepancyResolved ? 'Verified against Google route detour and toll slip.' : null,
                      resolvedAt: isDiscrepancyResolved ? new Date(completedAt.getTime() + 4 * 3600_000) : null,
                    },
                  },
                  payoutSnapshot: {
                    create: {
                      driverType: drv.driverType,
                      distanceKm: distKm,
                      baseRate: payout.baseRate,
                      applicablePercent: payout.applicablePercent,
                      isAfterEightPm: isNight,
                      calculatedAmount: payout.calculatedAmount,
                      outsourcedAmount: payout.outsourcedAmount,
                      isHeldForReview: false,
                      releasedById: isDiscrepancyResolved ? accountsId : null,
                      releasedAt: isDiscrepancyResolved ? new Date(completedAt.getTime() + 4 * 3600_000) : null,
                    },
                  },
                }
              : {}),
            ...(isB2c
              ? {
                  b2cDetail: {
                    create: {
                      packageId: b2cPackages[globalSeq % b2cPackages.length].id,
                      customerName: B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].name,
                      customerPhone: B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].phone,
                      customerEmail: B2C_CUSTOMERS[globalSeq % B2C_CUSTOMERS.length].email,
                      trackingToken: sha256Hex(`track:${tripCode}`).slice(0, 32),
                      customerRating: tripStatus === TripStatus.CLOSED ? (globalSeq % 2 === 0 ? 5 : 4) : null,
                      customerFeedback: tripStatus === TripStatus.CLOSED ? 'Very smooth ride and polite driver.' : null,
                      isOnTime: true,
                      invoicedAt: tripStatus === TripStatus.CLOSED ? new Date(completedAt.getTime() + 2 * 3600_000) : null,
                    },
                  },
                }
              : {}),
          },
        });

        // Expenses (~25% of closed trips)
        let expTotal = 0;
        const expensesJson: Array<{ type: string; amount: number }> = [];
        if (tripStatus === TripStatus.CLOSED && globalSeq % 4 === 0) {
          const expType = globalSeq % 8 === 0 ? TripExpenseType.FUEL : TripExpenseType.TOLL;
          const expAmt = expType === TripExpenseType.FUEL ? 350 : 120;
          expTotal = expAmt;
          expensesJson.push({ type: expType, amount: expAmt });
          pendingExpenses.push({
            id: detUuid(`exp:${tripCode}`),
            tripId,
            driverId: drv.id,
            type: expType,
            amount: expAmt,
            description: expType === TripExpenseType.FUEL ? 'Top-up diesel at BPCL NH-66' : 'NHAI FASTag Toll Plaza',
            receiptPath: `trip-expenses/${drv.id}/${tripCode}-receipt.jpg`,
            status: TripExpenseStatus.APPROVED,
            approvedAmount: expAmt,
            reviewedBy: accountsId,
            reviewedAt: new Date(completedAt.getTime() + 3 * 3600_000),
            createdAt: completedAt,
          });
        }

        // Concerns (~5% of trips)
        if (isReassigned || isMissedOrFailed) {
          pendingConcerns.push({
            id: detUuid(`concern:${tripCode}`),
            tripId,
            driverId: drv.id,
            type: isMissedOrFailed ? ConcernType.EMERGENCY : ConcernType.PRE_TRIP,
            reason: isMissedOrFailed ? ConcernReason.FLAT_TIRE : ConcernReason.SCHEDULE_CONFLICT,
            description: isMissedOrFailed ? 'Rear tyre puncture near Aluva flyover.' : 'Delayed on previous airport drop.',
            status: isMissedOrFailed ? ConcernStatus.CLOSED_BY_ADMIN : ConcernStatus.APPROVED,
            remark: 'Handled by Kochi Dispatch Desk.',
            latitude: route.pickupLat,
            longitude: route.pickupLng,
            createdAt: new Date(scheduledAt.getTime() - 25 * 60_000),
          });
        }

        // Driver Reviews (~35% of closed trips)
        if (tripStatus === TripStatus.CLOSED && globalSeq % 3 === 0) {
          pendingReviews.push({
            id: detUuid(`review:${tripCode}`),
            tripId,
            driverId: drv.id,
            rating: globalSeq % 9 === 0 ? 4 : 5,
            comment: REVIEW_COMMENTS[globalSeq % REVIEW_COMMENTS.length],
            reviewedByUserId: comp?.userId ?? null,
            createdAt: new Date(completedAt.getTime() + 30 * 60_000),
          });
        }

        // Activity logs
        pendingLogs.push(
          {
            id: detUuid(`log:${tripCode}:1`),
            tripId,
            eventType: TripActivityEventType.TRIP_CREATED,
            actorType: isB2c || isBackdated ? TripActivityActorType.ADMIN : TripActivityActorType.COMPANY,
            actorUserId: isB2c || isBackdated ? opsExecId : comp?.userId ?? opsExecId,
            actorName: isB2c || isBackdated ? 'Nikhil Thomas' : comp?.name ?? 'Partner',
            summary: `Trip ${tripCode} created for ${route.shortLabel}`,
            createdAt: new Date(scheduledAt.getTime() - 2 * 3600_000),
          },
          {
            id: detUuid(`log:${tripCode}:2`),
            tripId,
            eventType: TripActivityEventType.DRIVER_ASSIGNED,
            actorType: TripActivityActorType.ADMIN,
            actorUserId: opsExecId,
            actorName: 'Nikhil Thomas',
            actorRole: 'OPERATIONS_EXECUTIVE',
            toDriverId: drv.id,
            summary: `Assigned ${drv.fullName} (${drv.driverCode})`,
            createdAt: new Date(scheduledAt.getTime() - 90 * 60_000),
          },
        );
        if (tripStatus === TripStatus.CLOSED) {
          pendingLogs.push(
            {
              id: detUuid(`log:${tripCode}:3`),
              tripId,
              eventType: TripActivityEventType.TRIP_STARTED,
              actorType: TripActivityActorType.DRIVER,
              actorUserId: drv.userId,
              actorName: drv.fullName,
              toDriverId: drv.id,
              summary: `Driver started trip ${tripCode}`,
              createdAt: startedAt,
            },
            {
              id: detUuid(`log:${tripCode}:4`),
              tripId,
              eventType: isBackdated ? TripActivityEventType.BACKDATED_APPROVED : TripActivityEventType.TRIP_CLOSED,
              actorType: isBackdated ? TripActivityActorType.ADMIN : TripActivityActorType.DRIVER,
              actorUserId: isBackdated ? superAdmin.userId : drv.userId,
              actorName: isBackdated ? 'Super Admin' : drv.fullName,
              toDriverId: drv.id,
              summary: isBackdated
                ? `Backdated trip ${tripCode} approved by Super Admin`
                : `Driver closed trip ${tripCode} (${odoDelta} km)`,
              createdAt: completedAt,
            },
          );
        }

        if (tripStatus === TripStatus.CLOSED) {
          completedSummaries.push({
            tripId,
            tripCode,
            orderId,
            companyKey: comp?.key ?? null,
            companyId: comp?.id ?? null,
            companyName: comp?.name ?? 'Retail B2C',
            monthKey: m.key,
            driverId: drv.id,
            driverName: drv.fullName,
            driverCode: drv.driverCode,
            driverType: drv.driverType,
            driverSplitPercent: driverSplit,
            companySplitPercent: companySplit,
            tripAmount: clientFare,
            driverShare: payout.calculatedAmount,
            companyShare,
            expenseAmount: expTotal,
            expensesJson,
            completedAt,
            isB2c,
            isPreExistingCompany: comp?.isPreExisting ?? false,
            payoutHold: false,
          });
        }
      }
    }

    // Batch insert side-tables from historical loop
    await prisma.tripExpense.createMany({ data: pendingExpenses, skipDuplicates: true });
    await prisma.concern.createMany({ data: pendingConcerns, skipDuplicates: true });
    await prisma.driverReview.createMany({ data: pendingReviews, skipDuplicates: true });
    await prisma.tripActivityLog.createMany({ data: pendingLogs, skipDuplicates: true });

    // 8. Live Today (2026-11-28 IST) & Upcoming Operations across all active statuses
    const activeOpsScenarios: Array<{
      codeSuffix: string;
      companyKey: string;
      orderStatus: OrderStatus;
      tripStatus?: TripStatus;
      category: TripCategory;
      hourIst: number;
      dayOffset?: number;
      routeIdx: number;
      driverIdx: number;
      isCreditHeld?: boolean;
      isDiscrepancyHeld?: boolean;
      isBackdatedPending?: boolean;
      hasOpenConcern?: boolean;
      hasPendingExpense?: boolean;
    }> = [
      { codeSuffix: 'LIVE-01', companyKey: 'MALB', orderStatus: OrderStatus.ONGOING, tripStatus: TripStatus.ONGOING, category: TripCategory.DELIVERY, hourIst: 11, routeIdx: 0, driverIdx: 3 },
      { codeSuffix: 'LIVE-02', companyKey: 'COEV', orderStatus: OrderStatus.ONGOING, tripStatus: TripStatus.DRIVER_REACHED_DESTINATION, category: TripCategory.VEHICLE_CHANGE, hourIst: 12, routeIdx: 1, driverIdx: 4 },
      { codeSuffix: 'LIVE-03', companyKey: 'CLTL', orderStatus: OrderStatus.ONGOING, tripStatus: TripStatus.ISSUE_IN_BETWEEN_TRIP, category: TripCategory.DELIVERY, hourIst: 10, routeIdx: 9, driverIdx: 8, hasOpenConcern: true },
      { codeSuffix: 'LIVE-04', companyKey: 'MALB', orderStatus: OrderStatus.DRIVER_ASSIGNED, tripStatus: TripStatus.DRIVER_REACHED_PICKUP, category: TripCategory.RETURN, hourIst: 14, routeIdx: 2, driverIdx: 5 },
      { codeSuffix: 'LIVE-05', companyKey: 'TRVM', orderStatus: OrderStatus.DRIVER_ASSIGNED, tripStatus: TripStatus.ASSIGNED, category: TripCategory.OTHER_WORKS, hourIst: 16, routeIdx: 7, driverIdx: 6 },
      { codeSuffix: 'LIVE-06', companyKey: 'COEV', orderStatus: OrderStatus.DRIVER_ASSIGNED, tripStatus: TripStatus.ASSIGNED, category: TripCategory.DELIVERY, hourIst: 18, routeIdx: 3, driverIdx: 7 },
      { codeSuffix: 'LIVE-07', companyKey: 'MALB', orderStatus: OrderStatus.ACCEPTED, category: TripCategory.VEHICLE_CHANGE, hourIst: 17, routeIdx: 4, driverIdx: 0 },
      { codeSuffix: 'LIVE-08', companyKey: 'CLTL', orderStatus: OrderStatus.RECEIVED, category: TripCategory.DELIVERY, hourIst: 19, routeIdx: 10, driverIdx: 0 },
      { codeSuffix: 'LIVE-09', companyKey: 'TRVM', orderStatus: OrderStatus.HELD_FOR_CREDIT_APPROVAL, category: TripCategory.DELIVERY, hourIst: 20, routeIdx: 8, driverIdx: 0, isCreditHeld: true },
      { codeSuffix: 'LIVE-10', companyKey: 'COEV', orderStatus: OrderStatus.DRAFT, category: TripCategory.OTHER_WORKS, hourIst: 10, dayOffset: 1, routeIdx: 1, driverIdx: 0 },
      { codeSuffix: 'LIVE-11', companyKey: 'MALB', orderStatus: OrderStatus.COMPLETED, tripStatus: TripStatus.CLOSED, category: TripCategory.DELIVERY, hourIst: 9, routeIdx: 5, driverIdx: 9, isDiscrepancyHeld: true, hasPendingExpense: true },
      { codeSuffix: 'LIVE-12', companyKey: 'CLTL', orderStatus: OrderStatus.COMPLETED, tripStatus: TripStatus.CLOSED, category: TripCategory.RETURN, hourIst: 8, routeIdx: 11, driverIdx: 10, isDiscrepancyHeld: true, hasPendingExpense: true },
      { codeSuffix: 'BD-PEND-01', companyKey: 'MALB', orderStatus: OrderStatus.COMPLETED, tripStatus: TripStatus.CLOSED, category: TripCategory.DELIVERY, hourIst: 15, dayOffset: -1, routeIdx: 6, driverIdx: 11, isBackdatedPending: true },
      { codeSuffix: 'BD-PEND-02', companyKey: 'COEV', orderStatus: OrderStatus.COMPLETED, tripStatus: TripStatus.CLOSED, category: TripCategory.OTHER_WORKS, hourIst: 17, dayOffset: -2, routeIdx: 0, driverIdx: 12, isBackdatedPending: true },
    ];

    for (const sc of activeOpsScenarios) {
      const comp = activeB2bCompanies.find((c) => c.key === sc.companyKey) ?? activeB2bCompanies[0];
      const route = PROD_ROUTES[sc.routeIdx % PROD_ROUTES.length];
      const reg = regionMap.get(route.regionCode)!;
      const drv = activeDrivers[sc.driverIdx % activeDrivers.length];
      const scheduledAt = istDateToUtc(2026, 11, 28 + (sc.dayOffset ?? 0), sc.hourIst, 15);
      const fare = computeClientFare(comp.bands, comp.pricingMode, route.distanceKm);
      const orderCode = `ORD-2611-${sc.codeSuffix}`;
      const tripCode = `TRP-2611-${sc.codeSuffix}`;
      const orderId = detUuid(`order:${orderCode}`);

      if (
        sc.orderStatus === OrderStatus.ACCEPTED ||
        sc.orderStatus === OrderStatus.DRIVER_ASSIGNED ||
        sc.orderStatus === OrderStatus.ONGOING
      ) {
        openReservedByCompany.set(comp.key, (openReservedByCompany.get(comp.key) ?? 0) + fare);
      }

      await prisma.order.create({
        data: {
          id: orderId,
          code: orderCode,
          status: sc.orderStatus,
          source: OrderSource.B2B_PORTAL,
          companyId: comp.id,
          entityType: TripEntityType.B2B,
          category: sc.category,
          otpRequired: sc.category !== TripCategory.OTHER_WORKS,
          yardRuleRequired: true,
          workType: sc.category === TripCategory.OTHER_WORKS ? 'Showroom Yard Inspection' : null,
          notes: `Live operations scenario: ${sc.codeSuffix}`,
          deliveryOtp: sc.orderStatus !== OrderStatus.RECEIVED && sc.orderStatus !== OrderStatus.DRAFT ? '482915' : null,
          yardReceiverOtp:
            sc.category === TripCategory.RETURN || sc.category === TripCategory.VEHICLE_CHANGE ? '739104' : null,
          pickupRegionId: reg.id,
          isCreditHeld: Boolean(sc.isCreditHeld),
          creditHeldReason: sc.isCreditHeld ? 'Order exceeds available revolving credit limit' : null,
          createdAt: new Date(scheduledAt.getTime() - 3 * 3600_000),
          route: {
            create: {
              pickupAddress: route.pickupAddress,
              pickupLatitude: route.pickupLat,
              pickupLongitude: route.pickupLng,
              dropAddress: route.dropAddress,
              dropLatitude: route.dropLat,
              dropLongitude: route.dropLng,
              scheduledAt,
              distanceKm: route.distanceKm,
              etaMinutes: route.etaMinutes,
            },
          },
          vehicleRequirement: {
            create: {
              vehicleId: comp.vehicles[0]?.id ?? null,
              secondaryVehicleId: sc.category === TripCategory.VEHICLE_CHANGE ? comp.vehicles[1]?.id ?? null : null,
              vehicleNeeded: comp.vehicles[0]?.makeAndModel ?? 'Sedan',
              automatic: true,
              isElectric: comp.key === 'COEV',
            },
          },
          contact: { create: { contactName: comp.contactPerson, contactPhone: comp.phone } },
          fare: {
            create: {
              amount: sc.orderStatus === OrderStatus.COMPLETED || sc.orderStatus === OrderStatus.ONGOING ? fare : null,
              estimatedAmount: fare,
            },
          },
        },
      });

      if (sc.tripStatus) {
        const tripId = detUuid(`trip:${tripCode}`);
        const isClosed = sc.tripStatus === TripStatus.CLOSED;
        const isStarted = isClosed || sc.tripStatus === TripStatus.ONGOING || sc.tripStatus === TripStatus.DRIVER_REACHED_DESTINATION || sc.tripStatus === TripStatus.ISSUE_IN_BETWEEN_TRIP;
        const payout = computeDriverPayout(route.distanceKm, sc.hourIst >= 20, drv.driverType, fare);
        const odoDist = sc.isDiscrepancyHeld ? round2(route.distanceKm * 1.42) : route.distanceKm;
        const gpsDist = round2(route.distanceKm * 0.97);
        const discPct = round2((Math.abs(odoDist - gpsDist) / Math.max(1, gpsDist)) * 100);

        await prisma.trip.create({
          data: {
            id: tripId,
            code: tripCode,
            orderId,
            driverId: drv.id,
            status: sc.tripStatus,
            entityType: TripEntityType.B2B,
            category: sc.category,
            otpRequired: sc.category !== TripCategory.OTHER_WORKS,
            scheduledAt,
            company: comp.name,
            notes: `Live operations scenario: ${sc.codeSuffix}`,
            pickupRegionId: reg.id,
            isBackdated: Boolean(sc.isBackdatedPending),
            manualEvidence: Boolean(sc.isBackdatedPending),
            creatorAdminId: sc.isBackdatedPending ? opsExecId : null,
            backdatedJustification: sc.isBackdatedPending ? 'Offline dispatch during regional network outage' : null,
            backdatedEvidencePhotos: sc.isBackdatedPending
              ? ['backdated/start-odo.jpg', 'backdated/end-odo.jpg']
              : Prisma.JsonNull,
            route: {
              create: {
                pickupLatitude: route.pickupLat,
                pickupLongitude: route.pickupLng,
                destinationLatitude: route.dropLat,
                destinationLongitude: route.dropLng,
                pickupAddress: route.pickupAddress,
                dropAddress: route.dropAddress,
                routeShortLabel: route.shortLabel,
                vehicleNeeded: comp.vehicles[0]?.makeAndModel ?? 'Sedan',
                distanceKm: route.distanceKm,
                etaMinutes: route.etaMinutes,
              },
            },
            contact: { create: { contactName: comp.contactPerson, contactPhone: comp.phone, contactCompanyLabel: comp.name } },
            execution: {
              create: {
                startSelfiePath: isStarted ? `trip-start-selfies/${drv.id}/${tripId}/start.jpg` : null,
                closeSelfiePath: isClosed ? `trip-close-selfies/${drv.id}/${tripId}/close.jpg` : null,
                dropOtp: '482915',
                yardReceiverOtp: sc.category === TripCategory.RETURN || sc.category === TripCategory.VEHICLE_CHANGE ? '739104' : null,
                startOdometerReading: isStarted ? 21450 : null,
                startOdometerPhotoPath: isStarted ? `trip-evidence/2611/${tripCode}-odo-start.jpg` : null,
                endOdometerReading: isClosed ? round2(21450 + odoDist) : null,
                endOdometerPhotoPath: isClosed ? `trip-evidence/2611/${tripCode}-odo-end.jpg` : null,
                odometerDistanceKm: isClosed ? odoDist : null,
                gpsDistanceKm: isClosed ? gpsDist : null,
                discrepancyPercent: isClosed ? discPct : null,
                driverExplanation: sc.isDiscrepancyHeld ? 'Customer requested extra showroom drop loop before final yard check-in.' : null,
                startedAt: isStarted ? scheduledAt : null,
                completedAt: isClosed ? new Date(scheduledAt.getTime() + 45 * 60_000) : null,
                endedAt: isClosed ? new Date(scheduledAt.getTime() + 45 * 60_000) : null,
              },
            },
            ...(isClosed
              ? {
                  closure: { create: { outcome: TripOutcome.COMPLETED, closedBy: TripClosedBy.DRIVER } },
                  commercial: {
                    create: {
                      tripAmount: fare,
                      driverSplitPercent: comp.driverSplitPercent,
                      companySplitPercent: comp.companySplitPercent,
                      companyShareAmount: round2(fare - payout.calculatedAmount),
                      walletCreditAmount: payout.calculatedAmount,
                      payoutStatus:
                        sc.isDiscrepancyHeld || sc.isBackdatedPending ? TripPayoutStatus.HELD_FOR_REVIEW : TripPayoutStatus.CREDITED,
                      payoutHoldStatus:
                        sc.isDiscrepancyHeld || sc.isBackdatedPending ? TripPayoutHoldStatus.PENDING_REVIEW : TripPayoutHoldStatus.NONE,
                      appliedDriverType: drv.driverType,
                    },
                  },
                  odometerVerification: {
                    create: {
                      startOdometerReading: 21450,
                      endOdometerReading: round2(21450 + odoDist),
                      odometerDistanceKm: odoDist,
                      gpsDistanceKm: gpsDist,
                      discrepancyPercent: discPct,
                      isDiscrepancyHeld: Boolean(sc.isDiscrepancyHeld),
                      driverExplanation: sc.isDiscrepancyHeld ? 'Extra showroom loop requested at drop.' : null,
                    },
                  },
                  payoutSnapshot: {
                    create: {
                      driverType: drv.driverType,
                      distanceKm: route.distanceKm,
                      baseRate: payout.baseRate,
                      applicablePercent: payout.applicablePercent,
                      isAfterEightPm: sc.hourIst >= 20,
                      calculatedAmount: payout.calculatedAmount,
                      outsourcedAmount: payout.outsourcedAmount,
                      isHeldForReview: Boolean(sc.isDiscrepancyHeld || sc.isBackdatedPending),
                      holdReason: sc.isDiscrepancyHeld
                        ? 'Odometer vs GPS discrepancy exceeds 15% threshold'
                        : sc.isBackdatedPending
                          ? 'Awaiting Super Admin backdated approval'
                          : null,
                    },
                  },
                }
              : {}),
          },
        });

        if (sc.hasOpenConcern) {
          await prisma.concern.create({
            data: {
              id: detUuid(`concern:${tripCode}`),
              tripId,
              driverId: drv.id,
              type: ConcernType.EMERGENCY,
              reason: ConcernReason.VEHICLE_BREAKDOWN,
              description: 'Coolant overheating warning near Edappally Toll; awaiting relief vehicle.',
              status: ConcernStatus.PENDING_REVIEW,
              latitude: route.pickupLat,
              longitude: route.pickupLng,
            },
          });
        }
        if (sc.hasPendingExpense) {
          await prisma.tripExpense.create({
            data: {
              id: detUuid(`exp-live:${tripCode}`),
              tripId,
              driverId: drv.id,
              type: TripExpenseType.FUEL,
              amount: 480,
              description: 'Emergency fuel top-up during extended yard transfer',
              receiptPath: `trip-expenses/${drv.id}/${tripCode}-fuel.jpg`,
              status: TripExpenseStatus.SUBMITTED,
            },
          });
        }
      }
    }

    // 9. Monthly Statements (Oct 2025 – Nov 2026), Company Credit Ledger & Financial Transactions
    const companyUsedCredit = new Map<string, number>();

    for (const comp of activeB2bCompanies) {
      let runningUsed = 0;
      const limit = comp.creditLimit;

      // Initial credit ledger entry (for non-preexisting companies)
      if (!comp.isPreExisting) {
        await prisma.companyCreditLedger.create({
          data: {
            id: detUuid(`cledger:${comp.key}:init`),
            companyId: comp.id,
            type: CompanyCreditLedgerType.INITIAL_LIMIT,
            amount: limit,
            previousLimit: 0,
            newLimit: limit,
            previousUsed: 0,
            newUsed: 0,
            previousReserved: 0,
            newReserved: 0,
            reason: 'Initial revolving credit limit provisioned at onboarding',
            createdById: superAdmin.userId,
            createdAt: istDateToUtc(2025, 10, 2, 11, 30),
          },
        });
      }

      for (const m of MONTHS_14) {
        const items = completedSummaries.filter((t) => t.companyKey === comp.key && t.monthKey === m.key);
        if (items.length === 0) continue;

        const totalTripAmount = round2(items.reduce((a, b) => a + b.tripAmount, 0));
        const totalDriverShare = round2(items.reduce((a, b) => a + b.driverShare, 0));
        const totalCompanyShare = round2(items.reduce((a, b) => a + b.companyShare, 0));
        const totalExpenses = round2(items.reduce((a, b) => a + b.expenseAmount, 0));
        const billTotal = round2(totalTripAmount + totalExpenses);

        const isCurrentMonth = m.key === '2026-11';
        const isPrevMonth = m.key === '2026-10';
        const stmtStatus = isCurrentMonth
          ? comp.key === 'MALB'
            ? StatementStatus.PUBLISHED
            : StatementStatus.PENDING_VERIFICATION
          : isPrevMonth && comp.key === 'TRVM'
            ? StatementStatus.PUBLISHED
            : StatementStatus.PAID;

        const stmtNumber = `STMT-${m.year}${String(m.month).padStart(2, '0')}-${comp.key}`;
        const utr = stmtStatus === StatementStatus.PAID ? `UTR${m.code}${comp.key}9081` : null;
        const stmtId = detUuid(`stmt:${stmtNumber}`);
        const createdAt = istDateToUtc(m.year, m.month, Math.min(m.days, 28), 22, 0);
        const settledAt = stmtStatus === StatementStatus.PAID ? istDateToUtc(m.year, m.month, Math.min(m.days, 28), 23, 0) : null;

        await prisma.statement.create({
          data: {
            id: stmtId,
            statementNumber: stmtNumber,
            companyId: comp.id,
            month: m.key,
            status: stmtStatus,
            totalTripAmount,
            totalDriverShare,
            totalCompanyShare,
            tripsCount: items.length,
            totalExpenses,
            creatorAdminId: accountsId,
            firstApproverAdminId: stmtStatus !== StatementStatus.DRAFT ? existingAdmin.userId : null,
            firstVerifiedAt: stmtStatus !== StatementStatus.DRAFT ? createdAt : null,
            verifierAdminId:
              stmtStatus === StatementStatus.VERIFIED ||
              stmtStatus === StatementStatus.PUBLISHED ||
              stmtStatus === StatementStatus.PAID
                ? superAdmin.userId
                : null,
            secondVerifiedAt:
              stmtStatus === StatementStatus.VERIFIED ||
              stmtStatus === StatementStatus.PUBLISHED ||
              stmtStatus === StatementStatus.PAID
                ? createdAt
                : null,
            publishedAt: stmtStatus === StatementStatus.PUBLISHED || stmtStatus === StatementStatus.PAID ? createdAt : null,
            utrNumber: utr,
            paymentDate: settledAt,
            bankName: stmtStatus === StatementStatus.PAID ? 'HDFC Corporate Banking' : null,
            amountPaid: stmtStatus === StatementStatus.PAID ? billTotal : null,
            settledAt,
            settledByAdminId: stmtStatus === StatementStatus.PAID ? accountsId : null,
            createdAt,
            lineItems: {
              create: items.map((it) => ({
                tripId: it.tripId,
                tripCode: it.tripCode,
                driverId: it.driverId,
                driverName: it.driverName,
                driverCode: it.driverCode,
                expenses: it.expensesJson,
                expenseAmount: it.expenseAmount,
                tripAmount: it.tripAmount,
                driverSplitPercent: it.driverSplitPercent,
                companySplitPercent: it.companySplitPercent,
                driverShare: it.driverShare,
                companyShare: it.companyShare,
                completedAt: it.completedAt,
              })),
            },
          },
        });

        // Credit Ledger & Financial Transactions
        if (!comp.isPreExisting) {
          const prevUsed = runningUsed;
          const billedUsed = round2(prevUsed + billTotal);
          await prisma.companyCreditLedger.create({
            data: {
              id: detUuid(`cledger:${comp.key}:${m.key}:bill`),
              companyId: comp.id,
              type: CompanyCreditLedgerType.TRIP_BILLED,
              amount: billTotal,
              previousLimit: limit,
              newLimit: limit,
              previousUsed: prevUsed,
              newUsed: billedUsed,
              previousReserved: 0,
              newReserved: 0,
              referenceId: stmtNumber,
              reason: `Monthly statement ${stmtNumber} billed (${items.length} trips)`,
              createdById: accountsId,
              createdAt,
            },
          });
          runningUsed = billedUsed;

          await prisma.financialTransaction.create({
            data: {
              id: detUuid(`ftxn:comp-charge:${stmtNumber}`),
              transactionCode: `FTX-CHG-${m.code}-${comp.key}`,
              partyType: TransactionPartyType.COMPANY,
              partyId: comp.id,
              companyId: comp.id,
              type: TransactionType.DEBIT,
              category: TransactionCategory.COMPANY_INVOICE_CHARGE,
              amount: billTotal,
              referenceType: 'STATEMENT',
              referenceId: stmtNumber,
              idempotencyKey: `idem-chg-${stmtNumber}`,
              requestHash: sha256Hex(`chg:${stmtNumber}`),
              description: `Statement ${stmtNumber} invoice charge`,
              createdById: accountsId,
              createdAt,
            },
          });

          if (stmtStatus === StatementStatus.PAID) {
            const afterPay = round2(Math.max(0, runningUsed - billTotal));
            await prisma.companyCreditLedger.create({
              data: {
                id: detUuid(`cledger:${comp.key}:${m.key}:paid`),
                companyId: comp.id,
                type: CompanyCreditLedgerType.PAYMENT_RECEIVED,
                amount: billTotal,
                previousLimit: limit,
                newLimit: limit,
                previousUsed: runningUsed,
                newUsed: afterPay,
                previousReserved: 0,
                newReserved: 0,
                referenceId: utr ?? stmtNumber,
                reason: `Settlement received via ${utr}`,
                createdById: accountsId,
                createdAt: settledAt!,
              },
            });
            runningUsed = afterPay;

            await prisma.financialTransaction.create({
              data: {
                id: detUuid(`ftxn:comp-settle:${stmtNumber}`),
                transactionCode: `FTX-STL-${m.code}-${comp.key}`,
                partyType: TransactionPartyType.COMPANY,
                partyId: comp.id,
                companyId: comp.id,
                type: TransactionType.CREDIT,
                category: TransactionCategory.COMPANY_SETTLEMENT,
                amount: billTotal,
                referenceType: 'STATEMENT',
                referenceId: stmtNumber,
                utrNumber: utr,
                paymentMethod: 'NEFT',
                idempotencyKey: `idem-stl-${stmtNumber}`,
                requestHash: sha256Hex(`stl:${stmtNumber}`),
                description: `Payment settled for ${stmtNumber}`,
                createdById: accountsId,
                createdAt: settledAt!,
              },
            });
          }
        }
      }

      if (!comp.isPreExisting) {
        companyUsedCredit.set(comp.key, runningUsed);
      }
    }

    // Also add 1 partial payment / credit note example for Travancore Motors so all adjustment types exist
    const trvm = activeB2bCompanies.find((c) => c.key === 'TRVM');
    if (trvm) {
      const currUsed = companyUsedCredit.get('TRVM') ?? 0;
      const creditNoteAmt = 1500;
      const nextUsed = round2(Math.max(0, currUsed - creditNoteAmt));
      await prisma.companyCreditLedger.create({
        data: {
          id: detUuid('cledger:TRVM:credit-note-nov'),
          companyId: trvm.id,
          type: CompanyCreditLedgerType.CREDIT_NOTE,
          amount: creditNoteAmt,
          previousLimit: trvm.creditLimit,
          newLimit: trvm.creditLimit,
          previousUsed: currUsed,
          newUsed: nextUsed,
          previousReserved: 0,
          newReserved: 0,
          referenceId: 'CN-2611-001',
          reason: 'Goodwill discount for delayed dispatch on TRVM route',
          createdById: accountsId,
          createdAt: istDateToUtc(2026, 11, 26, 15, 0),
        },
      });
      companyUsedCredit.set('TRVM', nextUsed);
    }

    // Persist accurate CompanyCreditLimit for all non-preexisting companies (including suspended/pending)
    for (const comp of hydratedCompanies) {
      if (comp.isPreExisting) continue;
      const used = comp.key === 'KTMR' ? 94500 : (companyUsedCredit.get(comp.key) ?? 0);
      const reserved = openReservedByCompany.get(comp.key) ?? 0;
      await prisma.companyCreditLimit.upsert({
        where: { companyId: comp.id },
        update: {
          creditLimit: comp.creditLimit,
          usedCredit: used,
          reservedCredit: reserved,
          updatedById: superAdmin.userId,
        },
        create: {
          companyId: comp.id,
          creditLimit: comp.creditLimit,
          usedCredit: used,
          reservedCredit: reserved,
          updatedById: superAdmin.userId,
        },
      });
    }

    // 10. Driver Payout Batches, Monthly Payouts, Salary Accruals & Driver Ledger Transactions
    for (const m of MONTHS_14) {
      const monthTrips = completedSummaries.filter((t) => t.monthKey === m.key);
      const isSettledMonth = m.key !== '2026-11';

      if (isSettledMonth && monthTrips.length > 0) {
        const byDriver = new Map<string, { amount: number; count: number; tripIds: string[] }>();
        for (const t of monthTrips) {
          const prev = byDriver.get(t.driverId) ?? { amount: 0, count: 0, tripIds: [] };
          prev.amount = round2(prev.amount + t.driverShare + t.expenseAmount);
          prev.count += 1;
          prev.tripIds.push(t.tripId);
          byDriver.set(t.driverId, prev);
        }

        const batchId = detUuid(`payout-batch:${m.key}`);
        const batchNum = `PAY-${m.code}-001`;
        const settledAt = istDateToUtc(m.year, m.month, Math.min(m.days, 28), 20, 0);
        const batchTotal = round2(Array.from(byDriver.values()).reduce((a, b) => a + b.amount, 0));

        await prisma.driverPayoutBatch.create({
          data: {
            id: batchId,
            batchNumber: batchNum,
            settledByAdminId: accountsId,
            totalAmount: batchTotal,
            tripsCount: monthTrips.length,
            driversCount: byDriver.size,
            idempotencyKey: `idem-batch-${m.key}`,
            notes: `Monthly Kerala fleet payout settlement for ${m.key}`,
            settledAt,
            items: {
              create: Array.from(byDriver.entries()).map(([driverId, agg]) => ({
                driverId,
                amount: agg.amount,
                tripsCount: agg.count,
              })),
            },
          },
        });

        await prisma.tripCommercial.updateMany({
          where: { tripId: { in: monthTrips.map((t) => t.tripId) } },
          data: { payoutBatchId: batchId },
        });

        for (const [driverId, agg] of byDriver.entries()) {
          await prisma.driverMonthlyPayout.upsert({
            where: { driverId_month: { driverId, month: m.key } },
            update: {},
            create: {
              driverId,
              month: m.key,
              onHold: false,
              settledAt,
              settledByAdminId: accountsId,
              settlementAmount: agg.amount,
            },
          });

          await prisma.financialTransaction.create({
            data: {
              id: detUuid(`ftxn:drv-payout:${m.key}:${driverId}`),
              transactionCode: `FTX-PAY-${m.code}-${driverId.slice(0, 6).toUpperCase()}`,
              partyType: TransactionPartyType.DRIVER,
              partyId: driverId,
              driverId,
              type: TransactionType.DEBIT,
              category: TransactionCategory.DRIVER_PAYOUT,
              amount: agg.amount,
              referenceType: 'PAYOUT_BATCH',
              referenceId: batchNum,
              paymentMethod: 'IMPS',
              idempotencyKey: `idem-drv-pay-${m.key}-${driverId}`,
              requestHash: sha256Hex(`drv-pay:${m.key}:${driverId}`),
              description: `Monthly driver payout ${batchNum} (${agg.count} trips)`,
              createdById: accountsId,
              createdAt: settledAt,
            },
          });
        }
      }

      // Salaried driver accruals across all 14 months
      for (const drv of activeDrivers.filter((d) => d.driverType === DriverType.SALARIED && d.monthlySalary)) {
        await prisma.driverSalaryAccrual.upsert({
          where: { driverId_month: { driverId: drv.id, month: m.key } },
          update: {},
          create: {
            driverId: drv.id,
            month: m.key,
            amount: drv.monthlySalary!,
            status: isSettledMonth ? SalaryAccrualStatus.PAID : SalaryAccrualStatus.ACCRUED,
            createdAt: istDateToUtc(m.year, m.month, Math.min(m.days, 28), 18, 0),
          },
        });
      }
    }

    // Hold 1 driver's Nov 2026 monthly payout for admin review
    if (activeDrivers[9]) {
      await prisma.driverMonthlyPayout.upsert({
        where: { driverId_month: { driverId: activeDrivers[9].id, month: '2026-11' } },
        update: {},
        create: {
          driverId: activeDrivers[9].id,
          month: '2026-11',
          onHold: true,
          heldAt: istDateToUtc(2026, 11, 28, 10, 0),
          heldByAdminId: accountsId,
          holdReason: 'Pending odometer discrepancy verification on TRP-2611-LIVE-11',
        },
      });
    }

    // 11. Leave & Availability (today 2026-11-28, tomorrow 2026-11-29, + recent weeks)
    const todayDate = istDateOnly(2026, 11, 28);
    const tomorrowDate = istDateOnly(2026, 11, 29);

    for (let idx = 0; idx < activeDrivers.length; idx++) {
      const drv = activeDrivers[idx];
      const respToday =
        idx % 5 === 0
          ? AvailabilityResponseStatus.NO
          : idx % 4 === 0
            ? AvailabilityResponseStatus.NOT_MARKED
            : AvailabilityResponseStatus.YES;
      const reqToday =
        respToday === AvailabilityResponseStatus.NO
          ? idx === 0
            ? LeaveRequestStatus.APPROVED
            : LeaveRequestStatus.PENDING
          : LeaveRequestStatus.PENDING;

      await prisma.leaveRequest.upsert({
        where: { driverId_forDate: { driverId: drv.id, forDate: todayDate } },
        update: {},
        create: {
          driverId: drv.id,
          forDate: todayDate,
          responseStatus: respToday,
          requestStatus: reqToday,
          reason: respToday === AvailabilityResponseStatus.NO ? 'Family medical appointment' : null,
          reviewedByAdminId: reqToday === LeaveRequestStatus.APPROVED ? hrAdminId : null,
          reviewedAt: reqToday === LeaveRequestStatus.APPROVED ? istDateToUtc(2026, 11, 27, 19, 0) : null,
          promptSentAt: istDateToUtc(2026, 11, 27, 18, 0),
        },
      });

      await prisma.leaveRequest.upsert({
        where: { driverId_forDate: { driverId: drv.id, forDate: tomorrowDate } },
        update: {},
        create: {
          driverId: drv.id,
          forDate: tomorrowDate,
          responseStatus: idx % 3 === 0 ? AvailabilityResponseStatus.NOT_MARKED : AvailabilityResponseStatus.YES,
          requestStatus: LeaveRequestStatus.PENDING,
          promptSentAt: istDateToUtc(2026, 11, 28, 12, 0),
        },
      });
    }

    // 12. Maker-Checker Approval Requests (PENDING + APPROVED + REJECTED)
    const malbComp = activeB2bCompanies.find((c) => c.key === 'MALB')!;
    const coevComp = activeB2bCompanies.find((c) => c.key === 'COEV')!;
    const trvmComp = activeB2bCompanies.find((c) => c.key === 'TRVM')!;
    const approvalsData: Prisma.ApprovalRequestCreateManyInput[] = [
      {
        id: detUuid('approval:pending:credit'),
        requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
        targetType: 'COMPANY',
        targetId: trvmComp.id,
        requestedById: accountsId,
        status: ApprovalStatus.PENDING,
        payloadJson: {
          companyName: trvmComp.name,
          creditLimit: 320000,
          previousLimit: 180000,
          makerName: 'Meera Krishnan',
          makerRole: 'ACCOUNTS',
          reason: 'Q4 dealership expansion volume',
        },
        createdAt: istDateToUtc(2026, 11, 28, 11, 30),
      },
      {
        id: detUuid('approval:pending:chart'),
        requestType: ApprovalRequestType.CLIENT_PRICE_CHART,
        targetType: 'COMPANY',
        targetId: coevComp.id,
        requestedById: accountsId,
        status: ApprovalStatus.PENDING,
        payloadJson: {
          companyName: coevComp.name,
          name: 'Cochin EV 2027 Progressive Tariff',
          chartName: 'Cochin EV 2027 Progressive Tariff',
          pricingMode: 'PROGRESSIVE',
          makerName: 'Meera Krishnan',
          makerRole: 'ACCOUNTS',
          reason: 'Annual EV fleet tariff revision',
          bands: [
            { minDistanceKm: 0, maxDistanceKm: 15, baseFare: 340, ratePerKm: 20 },
            { minDistanceKm: 15, maxDistanceKm: 45, baseFare: 200, ratePerKm: 17 },
            { minDistanceKm: 45, maxDistanceKm: null, baseFare: 150, ratePerKm: 14 },
          ],
        },
        createdAt: istDateToUtc(2026, 11, 28, 14, 15),
      },
      {
        id: detUuid('approval:pending:salary'),
        requestType: ApprovalRequestType.DRIVER_SALARY_CHANGE,
        targetType: 'DRIVER',
        targetId: activeDrivers[4].id,
        requestedById: hrAdminId,
        status: ApprovalStatus.PENDING,
        payloadJson: {
          driverCode: activeDrivers[4].driverCode,
          monthlySalary: 32000,
          previousSalary: 28000,
          newSalary: 32000,
          makerName: 'Anjana Menon',
          makerRole: 'HR',
          reason: '1-year tenure increment',
        },
        createdAt: istDateToUtc(2026, 11, 28, 14, 45),
      },
      {
        id: detUuid('approval:pending:outsourced'),
        requestType: ApprovalRequestType.OUTSOURCED_PAYOUT,
        targetType: 'TRIP',
        targetId: detUuid('trip:TRP-2611-LIVE-11'),
        requestedById: opsExecId,
        status: ApprovalStatus.PENDING,
        payloadJson: {
          tripCode: 'TRP-2611-LIVE-11',
          outsourcedAmount: 950,
          payoutAmount: 950,
          makerName: 'Nikhil Thomas',
          makerRole: 'OPERATIONS_EXECUTIVE',
          reason: 'Outsourced relief driver night surcharge',
        },
        createdAt: istDateToUtc(2026, 11, 28, 15, 0),
      },
      {
        id: detUuid('approval:approved:credit'),
        requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
        targetType: 'COMPANY',
        targetId: malbComp.id,
        requestedById: accountsId,
        reviewedById: superAdmin.userId,
        status: ApprovalStatus.APPROVED,
        payloadJson: { companyName: malbComp.name, previousLimit: 350000, newLimit: 500000 },
        reviewedAt: istDateToUtc(2026, 10, 12, 16, 10),
        createdAt: istDateToUtc(2026, 10, 12, 12, 0),
      },
      {
        id: detUuid('approval:rejected:salary'),
        requestType: ApprovalRequestType.DRIVER_SALARY_CHANGE,
        targetType: 'DRIVER',
        targetId: activeDrivers[6].id,
        requestedById: hrAdminId,
        reviewedById: superAdmin.userId,
        status: ApprovalStatus.REJECTED,
        rejectionReason: 'Re-submit after Q4 attendance audit completes',
        payloadJson: { driverCode: activeDrivers[6].driverCode, previousSalary: 26000, newSalary: 31000 },
        reviewedAt: istDateToUtc(2026, 11, 5, 18, 0),
        createdAt: istDateToUtc(2026, 11, 5, 11, 0),
      },
    ];
    await prisma.approvalRequest.createMany({ data: approvalsData, skipDuplicates: true });

    // 13. Notifications for Admins, Companies, and Drivers
    const notificationsData: Prisma.NotificationCreateManyInput[] = [
      {
        id: detUuid('notif:admin:1'),
        userId: superAdmin.userId,
        companyId: trvmComp.id,
        title: 'Order ORD-2611-LIVE-09 held for credit approval',
        body: `${trvmComp.name} exceeded available revolving credit limit.`,
        type: 'ORDER_HELD_FOR_CREDIT',
        isMarkAsRead: false,
        createdAt: istDateToUtc(2026, 11, 28, 14, 10),
      },
      {
        id: detUuid('notif:admin:2'),
        userId: existingAdmin.userId,
        companyId: malbComp.id,
        title: 'Pending odometer discrepancy review',
        body: 'TRP-2611-LIVE-11 flagged with >15% odometer vs GPS variance.',
        type: 'ODOMETER_DISCREPANCY_HELD',
        isMarkAsRead: false,
        createdAt: istDateToUtc(2026, 11, 28, 11, 0),
      },
      {
        id: detUuid('notif:comp:malb:1'),
        companyId: malbComp.id,
        title: 'Statement STMT-202611-MALB published',
        body: 'November 2026 billing statement is ready for review and settlement.',
        type: 'STATEMENT_PUBLISHED',
        isMarkAsRead: false,
        createdAt: istDateToUtc(2026, 11, 28, 10, 30),
      },
      {
        id: detUuid('notif:comp:trvm:1'),
        companyId: trvmComp.id,
        title: 'Revolving Credit Limit Reached',
        body: 'Order ORD-2611-LIVE-09 is held for Admin credit decision.',
        type: 'CREDIT_LIMIT_EXCEEDED',
        isMarkAsRead: false,
        createdAt: istDateToUtc(2026, 11, 28, 14, 10),
      },
      {
        id: detUuid('notif:drv:1'),
        driverId: activeDrivers[3].id,
        title: 'Trip TRP-2611-LIVE-01 in progress',
        body: 'Maradu Auto Hub → Infopark Phase 2.',
        type: 'TRIP_STARTED',
        isMarkAsRead: true,
        readAt: istDateToUtc(2026, 11, 28, 11, 20),
        createdAt: istDateToUtc(2026, 11, 28, 11, 15),
      },
    ];
    await prisma.notification.createMany({ data: notificationsData, skipDuplicates: true });

    console.log(`Seeded ${completedSummaries.length} completed historical trips + 14 live/pending scenarios across 14 months.`);
  } else {
    console.log('Production seed marker ORD-2510-0001 already exists; skipping duplicate trip generation.');
  }

  void companySeedMap;
  void leadHeadId;
}

main()
  .catch((err) => {
    console.error('Production seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
