// ==============================================================================
// Portal Demo Database Seeder
// Idempotently upserts 3 companies, 4 drivers, 7 staff roles, 12 orders/trips,
// realistic INR fares, driver payouts, HireD revenue, statements, payout batch,
// and pending approval requests for Admin Portal RBAC verification.
// ==============================================================================

import crypto from 'node:crypto';
import {
  AdminRole,
  ApprovalRequestType,
  ApprovalStatus,
  ClientPricingMode,
  ConcernReason,
  ConcernStatus,
  ConcernType,
  DriverBankVerificationStatus,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverFuelCapability,
  DriverGearCapability,
  DriverStatus,
  DriverType,
  DriverVehicleCapability,
  DriverVerificationStage,
  OrderSource,
  OrderStatus,
  OutsourcedReviewStage,
  Prisma,
  PrismaClient,
  StatementStatus,
  TransactionCategory,
  TransactionPartyType,
  TransactionType,
  TripCategory,
  TripClosedBy,
  TripEntityType,
  TripExpenseStatus,
  TripExpenseType,
  TripOutcome,
  TripPayoutStatus,
  TripStatus,
  UserStatus,
  VehicleCategory,
  VehicleFuelType,
  VehicleTransmission,
} from '@prisma/client';
import argon2 from 'argon2';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DEMO_DOMAIN = 'portal-demo.hired.local';
const STATEMENT_MONTH = '2026-11';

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

function decimal(val: number | string): Prisma.Decimal {
  return new Prisma.Decimal(val).toDecimalPlaces(2);
}

interface StaffSpec {
  email: string;
  fullName: string;
  phone: string;
  role: AdminRole;
  canViewPrices: boolean;
}

interface CompanySpec {
  key: string;
  email: string;
  phone: string;
  companyName: string;
  contactPerson: string;
  address: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  pricingMode: ClientPricingMode;
  creditLimit: number;
  vehicles: Array<{
    makeAndModel: string;
    registrationNumber: string;
    transmission: VehicleTransmission;
    fuelType: VehicleFuelType;
    vehicleType: VehicleCategory;
  }>;
}

interface DriverSpec {
  driverCode: string;
  email: string;
  fullName: string;
  phone: string;
  zone: string;
  driverType: DriverType;
  monthlySalary?: number;
  salaryPayoutPercent: number;
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
  bankName: string;
  ifscCode: string;
  accountLast4: string;
}

interface TripSeedSpec {
  orderCode: string;
  tripCode: string;
  companyKey: string;
  driverCode: string;
  category: TripCategory;
  entityType: TripEntityType;
  source: OrderSource;
  orderStatus: OrderStatus;
  tripStatus: TripStatus;
  outcome: TripOutcome | null;
  closedBy: TripClosedBy;
  dayNovOrDec: { month: number; day: number; startHour: number; durationMin: number };
  pickupAddress: string;
  pickupShort: string;
  dropAddress: string;
  dropShort: string;
  distanceKm: number;
  etaMinutes: number;
  fareAmount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  driverPayoutAmount: number;
  companyShareAmount: number;
  payoutStatus: TripPayoutStatus | null;
  inBatch?: boolean;
  inStatement?: boolean;
  expense?: { type: TripExpenseType; amount: number; status: TripExpenseStatus; note: string };
  hasConcern?: boolean;
}

const STAFF_SPECS: StaffSpec[] = [
  { email: `superadmin@${DEMO_DOMAIN}`, fullName: 'Vikram Menon (Super Admin)', phone: '+919847010001', role: AdminRole.SUPER_ADMIN, canViewPrices: true },
  { email: `admin@${DEMO_DOMAIN}`, fullName: 'Nandini Nair (Admin)', phone: '+919847010002', role: AdminRole.ADMIN, canViewPrices: true },
  { email: `ops.masked@${DEMO_DOMAIN}`, fullName: 'Rohan Kurian (Ops Masked)', phone: '+919847010003', role: AdminRole.OPERATIONS_EXECUTIVE, canViewPrices: false },
  { email: `ops.prices@${DEMO_DOMAIN}`, fullName: 'Nikhil Thomas (Ops Prices)', phone: '+919847010004', role: AdminRole.OPERATIONS_EXECUTIVE, canViewPrices: true },
  { email: `hr@${DEMO_DOMAIN}`, fullName: 'Anjana Pillai (HR)', phone: '+919847010005', role: AdminRole.HR, canViewPrices: false },
  { email: `accounts@${DEMO_DOMAIN}`, fullName: 'Meera Krishnan (Accounts)', phone: '+919847010006', role: AdminRole.ACCOUNTS, canViewPrices: true },
  { email: `leadhead@${DEMO_DOMAIN}`, fullName: 'Aravind Varma (Lead Head)', phone: '+919847010007', role: AdminRole.LEAD_HEAD, canViewPrices: true },
];

const COMPANY_SPECS: CompanySpec[] = [
  {
    key: 'malabar',
    email: `malabar.auto@${DEMO_DOMAIN}`,
    phone: '+919847020001',
    companyName: 'Malabar Auto Mobility Pvt Ltd',
    contactPerson: 'Rajesh Panicker',
    address: 'NH-66 Bypass, Edappally, Kochi 682024',
    driverSplitPercent: 75,
    companySplitPercent: 25,
    pricingMode: ClientPricingMode.HYBRID,
    creditLimit: 500000,
    vehicles: [
      { makeAndModel: 'Toyota Innova Crysta', registrationNumber: 'KL-07-PD-1001', transmission: VehicleTransmission.AUTOMATIC, fuelType: VehicleFuelType.DIESEL, vehicleType: VehicleCategory.CAR },
      { makeAndModel: 'Mahindra Bolero Pik-Up', registrationNumber: 'KL-07-PD-1002', transmission: VehicleTransmission.MANUAL, fuelType: VehicleFuelType.DIESEL, vehicleType: VehicleCategory.PICKUP },
    ],
  },
  {
    key: 'cochin-ev',
    email: `cochin.ev@${DEMO_DOMAIN}`,
    phone: '+919847020002',
    companyName: 'Cochin EV Fleet Solutions',
    contactPerson: 'Deepa Joseph',
    address: 'Infopark Phase 2, Kakkanad, Kochi 682030',
    driverSplitPercent: 80,
    companySplitPercent: 20,
    pricingMode: ClientPricingMode.PRICE_CHART,
    creditLimit: 300000,
    vehicles: [
      { makeAndModel: 'Tata Nexon EV Max', registrationNumber: 'KL-07-PD-2001', transmission: VehicleTransmission.AUTOMATIC, fuelType: VehicleFuelType.ELECTRIC, vehicleType: VehicleCategory.CAR },
      { makeAndModel: 'BYD e6 MPV', registrationNumber: 'KL-07-PD-2002', transmission: VehicleTransmission.AUTOMATIC, fuelType: VehicleFuelType.ELECTRIC, vehicleType: VehicleCategory.VAN },
    ],
  },
  {
    key: 'travancore',
    email: `travancore.motors@${DEMO_DOMAIN}`,
    phone: '+919847020003',
    companyName: 'Travancore Logistics & Motors',
    contactPerson: 'Harishankar Menon',
    address: 'Kundannoor Junction, Maradu, Kochi 682304',
    driverSplitPercent: 70,
    companySplitPercent: 30,
    pricingMode: ClientPricingMode.CUSTOM_SPLIT,
    creditLimit: 250000,
    vehicles: [
      { makeAndModel: 'Force Traveller 17S', registrationNumber: 'KL-07-PD-3001', transmission: VehicleTransmission.MANUAL, fuelType: VehicleFuelType.DIESEL, vehicleType: VehicleCategory.TRAVELLER },
      { makeAndModel: 'Maruti Suzuki Ertiga', registrationNumber: 'KL-07-PD-3002', transmission: VehicleTransmission.MANUAL, fuelType: VehicleFuelType.PETROL, vehicleType: VehicleCategory.CAR },
    ],
  },
];

const DRIVER_SPECS: DriverSpec[] = [
  {
    driverCode: 'DRV-PD-01',
    email: `drv-pd-01@${DEMO_DOMAIN}`,
    fullName: 'Arjun Nair',
    phone: '+919847030001',
    zone: 'Edappally',
    driverType: DriverType.COMMISSION,
    salaryPayoutPercent: 0,
    vehicleTypes: [DriverVehicleCapability.CAR, DriverVehicleCapability.VAN, DriverVehicleCapability.PICKUP],
    fuelTypes: [DriverFuelCapability.FUEL, DriverFuelCapability.ELECTRIC],
    gearTypes: [DriverGearCapability.MANUAL, DriverGearCapability.AUTOMATIC],
    bankName: 'Federal Bank',
    ifscCode: 'FDRL0001012',
    accountLast4: '4101',
  },
  {
    driverCode: 'DRV-PD-02',
    email: `drv-pd-02@${DEMO_DOMAIN}`,
    fullName: 'Bilal Muhammed',
    phone: '+919847030002',
    zone: 'Kakkanad',
    driverType: DriverType.COMMISSION,
    salaryPayoutPercent: 0,
    vehicleTypes: [DriverVehicleCapability.CAR, DriverVehicleCapability.TRAVELLER],
    fuelTypes: [DriverFuelCapability.FUEL, DriverFuelCapability.ELECTRIC],
    gearTypes: [DriverGearCapability.MANUAL, DriverGearCapability.AUTOMATIC],
    bankName: 'HDFC Bank',
    ifscCode: 'HDFC0000514',
    accountLast4: '4102',
  },
  {
    driverCode: 'DRV-PD-03',
    email: `drv-pd-03@${DEMO_DOMAIN}`,
    fullName: 'Suresh Babu',
    phone: '+919847030003',
    zone: 'Maradu',
    driverType: DriverType.SALARIED,
    monthlySalary: 28000,
    salaryPayoutPercent: 25,
    vehicleTypes: [DriverVehicleCapability.CAR, DriverVehicleCapability.PICKUP, DriverVehicleCapability.TRAVELLER],
    fuelTypes: [DriverFuelCapability.FUEL],
    gearTypes: [DriverGearCapability.MANUAL],
    bankName: 'State Bank of India',
    ifscCode: 'SBIN0008615',
    accountLast4: '4103',
  },
  {
    driverCode: 'DRV-PD-04',
    email: `drv-pd-04@${DEMO_DOMAIN}`,
    fullName: 'Vineeth Raj',
    phone: '+919847030004',
    zone: 'Aluva',
    driverType: DriverType.OUTSOURCED,
    salaryPayoutPercent: 0,
    vehicleTypes: [DriverVehicleCapability.CAR, DriverVehicleCapability.VAN],
    fuelTypes: [DriverFuelCapability.FUEL, DriverFuelCapability.ELECTRIC],
    gearTypes: [DriverGearCapability.AUTOMATIC, DriverGearCapability.MANUAL],
    bankName: 'ICICI Bank',
    ifscCode: 'ICIC0000290',
    accountLast4: '4104',
  },
];

const TRIP_SPECS: TripSeedSpec[] = [
  // 8 Completed trips across categories & companies
  {
    orderCode: 'ORD-PD-001',
    tripCode: 'TRP-PD-001',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-01',
    category: TripCategory.DELIVERY,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 18, startHour: 9, durationMin: 95 },
    pickupAddress: 'Malabar Yard, Edappally, Kochi',
    pickupShort: 'Edappally Yard',
    dropAddress: 'Cochin International Airport, Nedumbassery',
    dropShort: 'CIAL Nedumbassery',
    distanceKm: 24.5,
    etaMinutes: 50,
    fareAmount: 2400,
    driverSplitPercent: 75,
    companySplitPercent: 25,
    driverPayoutAmount: 1800,
    companyShareAmount: 600,
    payoutStatus: TripPayoutStatus.SETTLED,
    inBatch: true,
    inStatement: true,
    expense: { type: TripExpenseType.TOLL, amount: 180, status: TripExpenseStatus.APPROVED, note: 'Airport toll receipt' },
  },
  {
    orderCode: 'ORD-PD-002',
    tripCode: 'TRP-PD-002',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-02',
    category: TripCategory.RETURN,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 20, startHour: 14, durationMin: 110 },
    pickupAddress: 'CIAL Nedumbassery, Kochi',
    pickupShort: 'CIAL Nedumbassery',
    dropAddress: 'Malabar Yard, Edappally, Kochi',
    dropShort: 'Edappally Yard',
    distanceKm: 25.0,
    etaMinutes: 55,
    fareAmount: 2000,
    driverSplitPercent: 75,
    companySplitPercent: 25,
    driverPayoutAmount: 1500,
    companyShareAmount: 500,
    payoutStatus: TripPayoutStatus.SETTLED,
    inBatch: true,
    inStatement: true,
  },
  {
    orderCode: 'ORD-PD-003',
    tripCode: 'TRP-PD-003',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-01',
    category: TripCategory.VEHICLE_CHANGE,
    entityType: TripEntityType.B2B,
    source: OrderSource.PHONE_WHATSAPP,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 22, startHour: 11, durationMin: 130 },
    pickupAddress: 'Edappally Hub, Kochi',
    pickupShort: 'Edappally Hub',
    dropAddress: 'Thrissur Service Center, Thrissur',
    dropShort: 'Thrissur Hub',
    distanceKm: 68.0,
    etaMinutes: 115,
    fareAmount: 3600,
    driverSplitPercent: 75,
    companySplitPercent: 25,
    driverPayoutAmount: 2700,
    companyShareAmount: 900,
    payoutStatus: TripPayoutStatus.CREDITED,
    inStatement: true,
    expense: { type: TripExpenseType.FUEL, amount: 650, status: TripExpenseStatus.PENDING, note: 'Highway diesel top-up' },
  },
  {
    orderCode: 'ORD-PD-004',
    tripCode: 'TRP-PD-004',
    companyKey: 'cochin-ev',
    driverCode: 'DRV-PD-02',
    category: TripCategory.DELIVERY,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 23, startHour: 10, durationMin: 75 },
    pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
    pickupShort: 'Infopark Ph2',
    dropAddress: 'MG Road Metro Hub, Ernakulam',
    dropShort: 'MG Road Hub',
    distanceKm: 16.5,
    etaMinutes: 40,
    fareAmount: 1500,
    driverSplitPercent: 80,
    companySplitPercent: 20,
    driverPayoutAmount: 1200,
    companyShareAmount: 300,
    payoutStatus: TripPayoutStatus.SETTLED,
    inBatch: true,
    inStatement: true,
  },
  {
    orderCode: 'ORD-PD-005',
    tripCode: 'TRP-PD-005',
    companyKey: 'cochin-ev',
    driverCode: 'DRV-PD-01',
    category: TripCategory.OTHER_WORKS,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.CLOSED_BY_ADMIN,
    closedBy: TripClosedBy.ADMIN,
    dayNovOrDec: { month: 11, day: 25, startHour: 15, durationMin: 90 },
    pickupAddress: 'Infopark EV Charging Bay, Kakkanad',
    pickupShort: 'Infopark EV Bay',
    dropAddress: 'Vyttila Mobility Hub, Kochi',
    dropShort: 'Vyttila Hub',
    distanceKm: 14.0,
    etaMinutes: 35,
    fareAmount: 1800,
    driverSplitPercent: 80,
    companySplitPercent: 20,
    driverPayoutAmount: 1440,
    companyShareAmount: 360,
    payoutStatus: TripPayoutStatus.SETTLED,
    inBatch: true,
    inStatement: true,
  },
  {
    orderCode: 'ORD-PD-006',
    tripCode: 'TRP-PD-006',
    companyKey: 'travancore',
    driverCode: 'DRV-PD-03',
    category: TripCategory.DELIVERY,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 27, startHour: 8, durationMin: 180 },
    pickupAddress: 'Kundannoor Junction, Maradu, Kochi',
    pickupShort: 'Kundannoor Yard',
    dropAddress: 'Technopark Phase 1, Thiruvananthapuram',
    dropShort: 'Technopark TVM',
    distanceKm: 195.0,
    etaMinutes: 240,
    fareAmount: 4800,
    driverSplitPercent: 25,
    companySplitPercent: 75,
    driverPayoutAmount: 1200,
    companyShareAmount: 3600,
    payoutStatus: TripPayoutStatus.CREDITED,
  },
  {
    orderCode: 'ORD-PD-007',
    tripCode: 'TRP-PD-007',
    companyKey: 'travancore',
    driverCode: 'DRV-PD-03',
    category: TripCategory.RETURN,
    entityType: TripEntityType.B2B,
    source: OrderSource.PHONE_WHATSAPP,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 11, day: 29, startHour: 13, durationMin: 120 },
    pickupAddress: 'Alappuzha Boat Jetty Hub',
    pickupShort: 'Alappuzha Hub',
    dropAddress: 'Kundannoor Junction, Maradu, Kochi',
    dropShort: 'Kundannoor Yard',
    distanceKm: 56.0,
    etaMinutes: 90,
    fareAmount: 2800,
    driverSplitPercent: 25,
    companySplitPercent: 75,
    driverPayoutAmount: 700,
    companyShareAmount: 2100,
    payoutStatus: TripPayoutStatus.CREDITED,
  },
  {
    orderCode: 'ORD-PD-008',
    tripCode: 'TRP-PD-008',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-04',
    category: TripCategory.B2C,
    entityType: TripEntityType.B2C,
    source: OrderSource.PHONE_WHATSAPP,
    orderStatus: OrderStatus.COMPLETED,
    tripStatus: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    dayNovOrDec: { month: 12, day: 1, startHour: 19, durationMin: 85 },
    pickupAddress: 'Lulu Mall, Edappally, Kochi',
    pickupShort: 'Lulu Edappally',
    dropAddress: 'Fort Kochi Ferry Terminal',
    dropShort: 'Fort Kochi',
    distanceKm: 22.0,
    etaMinutes: 55,
    fareAmount: 2600,
    driverSplitPercent: 69.23,
    companySplitPercent: 30.77,
    driverPayoutAmount: 1800,
    companyShareAmount: 800,
    payoutStatus: TripPayoutStatus.HELD_FOR_REVIEW,
  },

  // 4 Active / Exception trips
  {
    orderCode: 'ORD-PD-009',
    tripCode: 'TRP-PD-009',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-01',
    category: TripCategory.DELIVERY,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.ONGOING,
    tripStatus: TripStatus.ONGOING,
    outcome: null,
    closedBy: TripClosedBy.NONE,
    dayNovOrDec: { month: 12, day: 3, startHour: 8, durationMin: 60 },
    pickupAddress: 'Malabar Yard, Edappally, Kochi',
    pickupShort: 'Edappally Yard',
    dropAddress: 'Kalamassery Industrial Estate, Kochi',
    dropShort: 'Kalamassery',
    distanceKm: 12.5,
    etaMinutes: 30,
    fareAmount: 1400,
    driverSplitPercent: 75,
    companySplitPercent: 25,
    driverPayoutAmount: 0,
    companyShareAmount: 0,
    payoutStatus: TripPayoutStatus.NONE,
  },
  {
    orderCode: 'ORD-PD-010',
    tripCode: 'TRP-PD-010',
    companyKey: 'cochin-ev',
    driverCode: 'DRV-PD-02',
    category: TripCategory.RETURN,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.ONGOING,
    tripStatus: TripStatus.DRIVER_REACHED_PICKUP,
    outcome: null,
    closedBy: TripClosedBy.NONE,
    dayNovOrDec: { month: 12, day: 3, startHour: 9, durationMin: 45 },
    pickupAddress: 'SmartCity, Kakkanad, Kochi',
    pickupShort: 'SmartCity',
    dropAddress: 'Infopark Phase 2, Kakkanad, Kochi',
    dropShort: 'Infopark Ph2',
    distanceKm: 8.0,
    etaMinutes: 20,
    fareAmount: 1200,
    driverSplitPercent: 80,
    companySplitPercent: 20,
    driverPayoutAmount: 0,
    companyShareAmount: 0,
    payoutStatus: TripPayoutStatus.NONE,
  },
  {
    orderCode: 'ORD-PD-011',
    tripCode: 'TRP-PD-011',
    companyKey: 'travancore',
    driverCode: 'DRV-PD-03',
    category: TripCategory.VEHICLE_CHANGE,
    entityType: TripEntityType.B2B,
    source: OrderSource.B2B_PORTAL,
    orderStatus: OrderStatus.DRIVER_ASSIGNED,
    tripStatus: TripStatus.ASSIGNED,
    outcome: null,
    closedBy: TripClosedBy.NONE,
    dayNovOrDec: { month: 12, day: 3, startHour: 14, durationMin: 90 },
    pickupAddress: 'Kundannoor Junction, Maradu, Kochi',
    pickupShort: 'Kundannoor Yard',
    dropAddress: 'Angamaly Depot, Ernakulam',
    dropShort: 'Angamaly Depot',
    distanceKm: 34.0,
    etaMinutes: 65,
    fareAmount: 2200,
    driverSplitPercent: 25,
    companySplitPercent: 75,
    driverPayoutAmount: 0,
    companyShareAmount: 0,
    payoutStatus: TripPayoutStatus.NONE,
  },
  {
    orderCode: 'ORD-PD-012',
    tripCode: 'TRP-PD-012',
    companyKey: 'malabar',
    driverCode: 'DRV-PD-04',
    category: TripCategory.OTHER_WORKS,
    entityType: TripEntityType.B2B,
    source: OrderSource.PHONE_WHATSAPP,
    orderStatus: OrderStatus.ONGOING,
    tripStatus: TripStatus.ISSUE_IN_BETWEEN_TRIP,
    outcome: null,
    closedBy: TripClosedBy.NONE,
    dayNovOrDec: { month: 12, day: 3, startHour: 7, durationMin: 60 },
    pickupAddress: 'Edappally Hub, Kochi',
    pickupShort: 'Edappally Hub',
    dropAddress: 'Palarivattom Service Bay, Kochi',
    dropShort: 'Palarivattom',
    distanceKm: 9.5,
    etaMinutes: 25,
    fareAmount: 1350,
    driverSplitPercent: 75,
    companySplitPercent: 25,
    driverPayoutAmount: 0,
    companyShareAmount: 0,
    payoutStatus: TripPayoutStatus.NONE,
    hasConcern: true,
  },
];

async function upsertStaff(passwordHash: string, regionId: string) {
  const adminIdsByRole = new Map<AdminRole, string>();
  const adminIdsByEmail = new Map<string, string>();

  for (const spec of STAFF_SPECS) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {
        fullName: spec.fullName,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
      create: {
        id: detUuid(`user:${spec.email}`),
        email: spec.email,
        fullName: spec.fullName,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.admin.upsert({
      where: { userId: user.id },
      update: { role: spec.role, canViewPrices: spec.canViewPrices },
      create: { userId: user.id, role: spec.role, canViewPrices: spec.canViewPrices },
    });

    await prisma.adminRegion.upsert({
      where: { adminId_regionId: { adminId: user.id, regionId } },
      update: {},
      create: { adminId: user.id, regionId },
    });

    adminIdsByRole.set(spec.role, user.id);
    adminIdsByEmail.set(spec.email, user.id);
  }

  return { adminIdsByRole, adminIdsByEmail };
}

async function upsertCompanies(passwordHash: string, regionId: string, superAdminId: string) {
  const companiesByKey = new Map<string, { id: string; companyName: string; contactPerson: string; phone: string }>();

  for (const spec of COMPANY_SPECS) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {
        fullName: spec.contactPerson,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
      create: {
        id: detUuid(`user:${spec.email}`),
        email: spec.email,
        fullName: spec.contactPerson,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
    });

    const company = await prisma.company.upsert({
      where: { userId: user.id },
      update: {
        companyName: spec.companyName,
        contactPerson: spec.contactPerson,
        address: spec.address,
        driverSplitPercent: decimal(spec.driverSplitPercent),
        companySplitPercent: decimal(spec.companySplitPercent),
        pricingMode: spec.pricingMode,
        isActive: true,
        isSuspended: false,
        mustChangePassword: false,
      },
      create: {
        id: detUuid(`company:${spec.key}`),
        userId: user.id,
        companyName: spec.companyName,
        contactPerson: spec.contactPerson,
        address: spec.address,
        driverSplitPercent: decimal(spec.driverSplitPercent),
        companySplitPercent: decimal(spec.companySplitPercent),
        pricingMode: spec.pricingMode,
        isActive: true,
        isSuspended: false,
        mustChangePassword: false,
      },
    });

    await prisma.companyRegion.upsert({
      where: { companyId_regionId: { companyId: company.id, regionId } },
      update: {},
      create: { companyId: company.id, regionId },
    });

    await prisma.companyCreditLimit.upsert({
      where: { companyId: company.id },
      update: {
        creditLimit: decimal(spec.creditLimit),
        updatedById: superAdminId,
      },
      create: {
        companyId: company.id,
        creditLimit: decimal(spec.creditLimit),
        updatedById: superAdminId,
      },
    });

    for (const v of spec.vehicles) {
      const vehicleId = detUuid(`vehicle:${v.registrationNumber}`);
      await prisma.companyVehicle.upsert({
        where: { id: vehicleId },
        update: {
          companyId: company.id,
          makeAndModel: v.makeAndModel,
          registrationNumber: v.registrationNumber,
          transmission: v.transmission,
          fuelType: v.fuelType,
          vehicleType: v.vehicleType,
          isAvailable: true,
        },
        create: {
          id: vehicleId,
          companyId: company.id,
          makeAndModel: v.makeAndModel,
          registrationNumber: v.registrationNumber,
          transmission: v.transmission,
          fuelType: v.fuelType,
          vehicleType: v.vehicleType,
          isAvailable: true,
        },
      });
    }

    companiesByKey.set(spec.key, {
      id: company.id,
      companyName: company.companyName,
      contactPerson: spec.contactPerson,
      phone: spec.phone,
    });
  }

  return companiesByKey;
}

async function upsertDrivers(passwordHash: string, regionId: string) {
  const driversByCode = new Map<string, { id: string; driverCode: string; fullName: string; driverType: DriverType }>();

  for (const spec of DRIVER_SPECS) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {
        fullName: spec.fullName,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
      create: {
        id: detUuid(`user:${spec.email}`),
        email: spec.email,
        fullName: spec.fullName,
        phone: spec.phone,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
    });

    const driver = await prisma.driver.upsert({
      where: { driverCode: spec.driverCode },
      update: {
        zone: spec.zone,
        regionId,
        status: DriverStatus.ACTIVE,
        driverType: spec.driverType,
        monthlySalary: spec.monthlySalary ? decimal(spec.monthlySalary) : null,
        salaryPayoutPercent: decimal(spec.salaryPayoutPercent),
        verificationStage: DriverVerificationStage.ACTIVE,
        vehicleTypes: spec.vehicleTypes,
        fuelTypes: spec.fuelTypes,
        gearTypes: spec.gearTypes,
        isOnline: true,
      },
      create: {
        id: detUuid(`driver:${spec.driverCode}`),
        userId: user.id,
        driverCode: spec.driverCode,
        zone: spec.zone,
        regionId,
        status: DriverStatus.ACTIVE,
        driverType: spec.driverType,
        monthlySalary: spec.monthlySalary ? decimal(spec.monthlySalary) : null,
        salaryPayoutPercent: decimal(spec.salaryPayoutPercent),
        verificationStage: DriverVerificationStage.ACTIVE,
        vehicleTypes: spec.vehicleTypes,
        fuelTypes: spec.fuelTypes,
        gearTypes: spec.gearTypes,
        isOnline: true,
      },
    });

    await prisma.driverRegion.upsert({
      where: { driverId_regionId: { driverId: driver.id, regionId } },
      update: {},
      create: { driverId: driver.id, regionId },
    });

    await prisma.driverBankAccount.upsert({
      where: { driverId: driver.id },
      update: {
        accountHolderName: spec.fullName,
        accountNumber: `XXXX${spec.accountLast4}`,
        ifscCode: spec.ifscCode,
        bankName: spec.bankName,
        verificationStatus: DriverBankVerificationStatus.APPROVED,
      },
      create: {
        driverId: driver.id,
        accountHolderName: spec.fullName,
        accountNumber: `XXXX${spec.accountLast4}`,
        ifscCode: spec.ifscCode,
        bankName: spec.bankName,
        verificationStatus: DriverBankVerificationStatus.APPROVED,
      },
    });

    const kycSlots: Array<{ documentType: DriverDocumentType; side: DriverDocumentSide }> = [
      { documentType: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
      { documentType: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
      { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
      { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
      { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
      { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
    ];

    for (const slot of kycSlots) {
      await prisma.driverDocument.upsert({
        where: {
          driverId_documentType_side: {
            driverId: driver.id,
            documentType: slot.documentType,
            side: slot.side,
          },
        },
        update: { status: DriverDocumentStatus.APPROVED },
        create: {
          id: detUuid(`portal-demo:doc:${spec.driverCode}:${slot.documentType}:${slot.side}`),
          driverId: driver.id,
          documentType: slot.documentType,
          side: slot.side,
          objectKey: `portal-demo/${spec.driverCode}/${slot.documentType.toLowerCase()}_${slot.side.toLowerCase()}.jpg`,
          originalFileName: `${slot.documentType.toLowerCase()}_${slot.side.toLowerCase()}.jpg`,
          contentType: 'image/jpeg',
          sizeBytes: 102400,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: istDateToUtc(2026, 11, 1, 10, 0),
          reviewedAt: istDateToUtc(2026, 11, 1, 12, 0),
        },
      });
    }

    driversByCode.set(spec.driverCode, {
      id: driver.id,
      driverCode: spec.driverCode,
      fullName: spec.fullName,
      driverType: spec.driverType,
    });
  }

  return driversByCode;
}

async function seedPortalDemo() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Portal demo seed requires NODE_ENV=development.');
  }

  const adminPass = process.env.SEED_ADMIN_PASSWORD ?? 'DummySeed@2026';
  const driverPass = process.env.SEED_DRIVER_PASSWORD ?? 'DummySeed@2026';
  const companyPass = process.env.SEED_COMPANY_PASSWORD ?? 'DummyCompany@2026';

  const [adminHash, driverHash, companyHash] = await Promise.all([
    argon2.hash(adminPass),
    argon2.hash(driverPass),
    argon2.hash(companyPass),
  ]);

  // 1. Region
  const region = await prisma.region.upsert({
    where: { code: 'KOCHI' },
    update: { name: 'Kochi', isActive: true },
    create: { id: detUuid('region:KOCHI'), name: 'Kochi', code: 'KOCHI', isActive: true },
  });

  // 2. Staff, Companies, Drivers
  const { adminIdsByRole, adminIdsByEmail } = await upsertStaff(adminHash, region.id);
  const superAdminId = adminIdsByRole.get(AdminRole.SUPER_ADMIN)!;
  const accountsId = adminIdsByRole.get(AdminRole.ACCOUNTS)!;
  const opsPricesId = adminIdsByEmail.get(`ops.prices@${DEMO_DOMAIN}`)!;

  const companiesByKey = await upsertCompanies(companyHash, region.id, superAdminId);
  const driversByCode = await upsertDrivers(driverHash, region.id);

  // 3. Payout Batch (settling 4 completed trips)
  const batchTrips = TRIP_SPECS.filter((t) => t.inBatch);
  const batchTotal = batchTrips.reduce((sum, t) => sum.add(decimal(t.driverPayoutAmount)), decimal(0));
  const batchDrivers = new Set(batchTrips.map((t) => t.driverCode));

  const payoutBatch = await prisma.driverPayoutBatch.upsert({
    where: { batchNumber: 'BATCH-PD-202611-01' },
    update: {
      settledByAdminId: accountsId,
      totalAmount: batchTotal,
      tripsCount: batchTrips.length,
      driversCount: batchDrivers.size,
      notes: 'Portal demo November settlement batch',
    },
    create: {
      id: detUuid('portal-demo:batch:1'),
      batchNumber: 'BATCH-PD-202611-01',
      settledByAdminId: accountsId,
      totalAmount: batchTotal,
      tripsCount: batchTrips.length,
      driversCount: batchDrivers.size,
      idempotencyKey: 'portal-demo:batch:202611-01',
      notes: 'Portal demo November settlement batch',
      settledAt: istDateToUtc(2026, 11, 28, 17, 30),
    },
  });

  for (const dCode of batchDrivers) {
    const driver = driversByCode.get(dCode)!;
    const dTrips = batchTrips.filter((t) => t.driverCode === dCode);
    const dTotal = dTrips.reduce((sum, t) => sum.add(decimal(t.driverPayoutAmount)), decimal(0));
    await prisma.driverPayoutBatchItem.upsert({
      where: { payoutBatchId_driverId: { payoutBatchId: payoutBatch.id, driverId: driver.id } },
      update: { amount: dTotal, tripsCount: dTrips.length },
      create: {
        id: detUuid(`portal-demo:batch-item:${dCode}`),
        payoutBatchId: payoutBatch.id,
        driverId: driver.id,
        amount: dTotal,
        tripsCount: dTrips.length,
      },
    });
  }

  // 4. Orders, Trips, Fares, Commercials, Expenses, Concerns, Transactions
  const seededTrips = new Map<string, { id: string; completedAt: Date | null }>();

  for (const spec of TRIP_SPECS) {
    const company = companiesByKey.get(spec.companyKey)!;
    const driver = driversByCode.get(spec.driverCode)!;
    const scheduledAt = istDateToUtc(2026, spec.dayNovOrDec.month, spec.dayNovOrDec.day, spec.dayNovOrDec.startHour, 0);
    const isClosed = spec.tripStatus === TripStatus.CLOSED;
    const completedAt = isClosed ? new Date(scheduledAt.getTime() + spec.dayNovOrDec.durationMin * 60_000) : null;

    const order = await prisma.order.upsert({
      where: { code: spec.orderCode },
      update: {
        status: spec.orderStatus,
        source: spec.source,
        companyId: company.id,
        entityType: spec.entityType,
        category: spec.category,
        pickupRegionId: region.id,
      },
      create: {
        id: detUuid(`portal-demo:order:${spec.orderCode}`),
        code: spec.orderCode,
        status: spec.orderStatus,
        source: spec.source,
        companyId: company.id,
        entityType: spec.entityType,
        category: spec.category,
        pickupRegionId: region.id,
        notes: `Portal demo ${spec.category} order`,
      },
    });

    await prisma.orderRoute.upsert({
      where: { orderId: order.id },
      update: {
        pickupAddress: spec.pickupAddress,
        pickupShortName: spec.pickupShort,
        dropAddress: spec.dropAddress,
        dropShortName: spec.dropShort,
        scheduledAt,
        distanceKm: decimal(spec.distanceKm),
        etaMinutes: spec.etaMinutes,
      },
      create: {
        orderId: order.id,
        pickupAddress: spec.pickupAddress,
        pickupShortName: spec.pickupShort,
        dropAddress: spec.dropAddress,
        dropShortName: spec.dropShort,
        scheduledAt,
        distanceKm: decimal(spec.distanceKm),
        etaMinutes: spec.etaMinutes,
      },
    });

    await prisma.orderContact.upsert({
      where: { orderId: order.id },
      update: { contactName: company.contactPerson, contactPhone: company.phone },
      create: { orderId: order.id, contactName: company.contactPerson, contactPhone: company.phone },
    });

    await prisma.orderFare.upsert({
      where: { orderId: order.id },
      update: {
        estimatedAmount: decimal(spec.fareAmount),
        amount: decimal(spec.fareAmount),
        fareConfirmedAt: isClosed ? completedAt : null,
        fareConfirmedBy: isClosed ? accountsId : null,
      },
      create: {
        orderId: order.id,
        estimatedAmount: decimal(spec.fareAmount),
        amount: decimal(spec.fareAmount),
        fareConfirmedAt: isClosed ? completedAt : null,
        fareConfirmedBy: isClosed ? accountsId : null,
      },
    });

    const trip = await prisma.trip.upsert({
      where: { code: spec.tripCode },
      update: {
        orderId: order.id,
        driverId: driver.id,
        status: spec.tripStatus,
        entityType: spec.entityType,
        category: spec.category,
        scheduledAt,
        company: company.companyName,
        pickupRegionId: region.id,
        creatorAdminId: opsPricesId,
      },
      create: {
        id: detUuid(`portal-demo:trip:${spec.tripCode}`),
        code: spec.tripCode,
        orderId: order.id,
        driverId: driver.id,
        status: spec.tripStatus,
        entityType: spec.entityType,
        category: spec.category,
        scheduledAt,
        company: company.companyName,
        pickupRegionId: region.id,
        creatorAdminId: opsPricesId,
      },
    });

    seededTrips.set(spec.tripCode, { id: trip.id, completedAt });

    await prisma.tripRoute.upsert({
      where: { tripId: trip.id },
      update: {
        pickupLatitude: decimal('10.026100'),
        pickupLongitude: decimal('76.312500'),
        destinationLatitude: decimal('10.151800'),
        destinationLongitude: decimal('76.401900'),
        pickupAddress: spec.pickupAddress,
        dropAddress: spec.dropAddress,
        pickupShortName: spec.pickupShort,
        dropShortName: spec.dropShort,
        routeShortLabel: `${spec.pickupShort} → ${spec.dropShort}`,
        vehicleNeeded: 'CAR',
        distanceKm: decimal(spec.distanceKm),
        etaMinutes: spec.etaMinutes,
      },
      create: {
        tripId: trip.id,
        pickupLatitude: decimal('10.026100'),
        pickupLongitude: decimal('76.312500'),
        destinationLatitude: decimal('10.151800'),
        destinationLongitude: decimal('76.401900'),
        pickupAddress: spec.pickupAddress,
        dropAddress: spec.dropAddress,
        pickupShortName: spec.pickupShort,
        dropShortName: spec.dropShort,
        routeShortLabel: `${spec.pickupShort} → ${spec.dropShort}`,
        vehicleNeeded: 'CAR',
        distanceKm: decimal(spec.distanceKm),
        etaMinutes: spec.etaMinutes,
      },
    });

    await prisma.tripContact.upsert({
      where: { tripId: trip.id },
      update: { contactName: company.contactPerson, contactPhone: company.phone, contactCompanyLabel: company.companyName },
      create: { tripId: trip.id, contactName: company.contactPerson, contactPhone: company.phone, contactCompanyLabel: company.companyName },
    });

    const startOdo = 10000 + spec.dayNovOrDec.day * 50;
    const endOdo = isClosed ? startOdo + Math.round(spec.distanceKm) : null;
    await prisma.tripExecution.upsert({
      where: { tripId: trip.id },
      update: {
        startedAt: spec.tripStatus === TripStatus.ASSIGNED ? null : scheduledAt,
        completedAt,
        endedAt: completedAt,
        startOdometerReading: decimal(startOdo),
        endOdometerReading: endOdo !== null ? decimal(endOdo) : null,
        odometerDistanceKm: isClosed ? decimal(spec.distanceKm) : null,
      },
      create: {
        tripId: trip.id,
        startedAt: spec.tripStatus === TripStatus.ASSIGNED ? null : scheduledAt,
        completedAt,
        endedAt: completedAt,
        startOdometerReading: decimal(startOdo),
        endOdometerReading: endOdo !== null ? decimal(endOdo) : null,
        odometerDistanceKm: isClosed ? decimal(spec.distanceKm) : null,
      },
    });

    await prisma.tripClosure.upsert({
      where: { tripId: trip.id },
      update: { outcome: spec.outcome, closedBy: spec.closedBy },
      create: { tripId: trip.id, outcome: spec.outcome, closedBy: spec.closedBy },
    });

    const isPayoutCredited = isClosed && spec.payoutStatus !== TripPayoutStatus.HELD_FOR_REVIEW;
    await prisma.tripCommercial.upsert({
      where: { tripId: trip.id },
      update: {
        tripAmount: decimal(spec.fareAmount),
        driverSplitPercent: decimal(spec.driverSplitPercent),
        companySplitPercent: decimal(spec.companySplitPercent),
        companyShareAmount: decimal(spec.companyShareAmount),
        walletCreditAmount: decimal(spec.driverPayoutAmount),
        payoutStatus: spec.payoutStatus,
        appliedDriverType: driver.driverType,
        payoutCreditedAt: isPayoutCredited ? completedAt : null,
        settledPayoutAt: spec.inBatch ? payoutBatch.settledAt : null,
        payoutBatchId: spec.inBatch ? payoutBatch.id : null,
      },
      create: {
        tripId: trip.id,
        tripAmount: decimal(spec.fareAmount),
        driverSplitPercent: decimal(spec.driverSplitPercent),
        companySplitPercent: decimal(spec.companySplitPercent),
        companyShareAmount: decimal(spec.companyShareAmount),
        walletCreditAmount: decimal(spec.driverPayoutAmount),
        payoutStatus: spec.payoutStatus,
        appliedDriverType: driver.driverType,
        payoutCreditedAt: isPayoutCredited ? completedAt : null,
        settledPayoutAt: spec.inBatch ? payoutBatch.settledAt : null,
        payoutBatchId: spec.inBatch ? payoutBatch.id : null,
      },
    });

    if (spec.expense) {
      await prisma.tripExpense.upsert({
        where: { id: detUuid(`portal-demo:expense:${spec.tripCode}`) },
        update: {
          amount: decimal(spec.expense.amount),
          status: spec.expense.status,
          description: spec.expense.note,
        },
        create: {
          id: detUuid(`portal-demo:expense:${spec.tripCode}`),
          tripId: trip.id,
          driverId: driver.id,
          type: spec.expense.type,
          amount: decimal(spec.expense.amount),
          approvedAmount: spec.expense.status === TripExpenseStatus.APPROVED ? decimal(spec.expense.amount) : null,
          status: spec.expense.status,
          description: spec.expense.note,
          reviewedBy: spec.expense.status === TripExpenseStatus.APPROVED ? accountsId : null,
          reviewedAt: spec.expense.status === TripExpenseStatus.APPROVED ? completedAt : null,
        },
      });
    }

    if (spec.hasConcern) {
      await prisma.concern.upsert({
        where: { id: detUuid(`portal-demo:concern:${spec.tripCode}`) },
        update: { status: ConcernStatus.PENDING_REVIEW },
        create: {
          id: detUuid(`portal-demo:concern:${spec.tripCode}`),
          tripId: trip.id,
          driverId: driver.id,
          type: ConcernType.EMERGENCY,
          reason: ConcernReason.FLAT_TIRE,
          description: 'Portal demo: Minor tyre puncture reported near Palarivattom.',
          status: ConcernStatus.PENDING_REVIEW,
        },
      });
    }

    if (isClosed && spec.driverPayoutAmount > 0) {
      const txKey = `portal-demo:tx:earning:${spec.tripCode}`;
      await prisma.financialTransaction.createMany({
        data: [
          {
            id: detUuid(txKey),
            transactionCode: `TX-${spec.tripCode}`,
            partyType: TransactionPartyType.DRIVER,
            partyId: driver.id,
            driverId: driver.id,
            type: TransactionType.CREDIT,
            category: TransactionCategory.TRIP_EARNING,
            amount: decimal(spec.driverPayoutAmount),
            referenceType: 'TRIP',
            referenceId: trip.id,
            idempotencyKey: txKey,
            requestHash: sha256Hex(txKey),
            description: `Trip earning for ${spec.tripCode}`,
            createdById: accountsId,
          },
        ],
        skipDuplicates: true,
      });
    }
  }

  // 5. Statements (Malabar = PUBLISHED, Cochin EV = VERIFIED)
  const statementConfigs = [
    { key: 'malabar', number: 'STM-PD-202611-01', status: StatementStatus.PUBLISHED },
    { key: 'cochin-ev', number: 'STM-PD-202611-02', status: StatementStatus.VERIFIED },
  ];

  for (const cfg of statementConfigs) {
    const company = companiesByKey.get(cfg.key)!;
    const stTrips = TRIP_SPECS.filter((t) => t.companyKey === cfg.key && t.inStatement);
    const totalTripAmount = stTrips.reduce((s, t) => s.add(decimal(t.fareAmount)), decimal(0));
    const totalDriverShare = stTrips.reduce((s, t) => s.add(decimal(t.driverPayoutAmount)), decimal(0));
    const totalCompanyShare = stTrips.reduce((s, t) => s.add(decimal(t.companyShareAmount)), decimal(0));

    const statement = await prisma.statement.upsert({
      where: { companyId_month: { companyId: company.id, month: STATEMENT_MONTH } },
      update: {
        statementNumber: cfg.number,
        status: cfg.status,
        totalTripAmount,
        totalDriverShare,
        totalCompanyShare,
        invoiceTotal: totalTripAmount,
        tripsCount: stTrips.length,
        creatorAdminId: accountsId,
        verifierAdminId: superAdminId,
      },
      create: {
        id: detUuid(`portal-demo:statement:${cfg.key}`),
        statementNumber: cfg.number,
        companyId: company.id,
        month: STATEMENT_MONTH,
        status: cfg.status,
        totalTripAmount,
        totalDriverShare,
        totalCompanyShare,
        invoiceTotal: totalTripAmount,
        tripsCount: stTrips.length,
        creatorAdminId: accountsId,
        verifierAdminId: superAdminId,
        publishedAt: cfg.status === StatementStatus.PUBLISHED ? istDateToUtc(2026, 12, 1, 10, 0) : null,
      },
    });

    for (const t of stTrips) {
      const driver = driversByCode.get(t.driverCode)!;
      const tripRecord = seededTrips.get(t.tripCode)!;
      await prisma.statementLineItem.upsert({
        where: { statementId_tripId: { statementId: statement.id, tripId: tripRecord.id } },
        update: {
          tripAmount: decimal(t.fareAmount),
          driverShare: decimal(t.driverPayoutAmount),
          companyShare: decimal(t.companyShareAmount),
        },
        create: {
          id: detUuid(`portal-demo:stmt-line:${t.tripCode}`),
          statementId: statement.id,
          tripId: tripRecord.id,
          tripCode: t.tripCode,
          driverId: driver.id,
          driverName: driver.fullName,
          driverCode: driver.driverCode,
          tripAmount: decimal(t.fareAmount),
          driverSplitPercent: decimal(t.driverSplitPercent),
          companySplitPercent: decimal(t.companySplitPercent),
          driverShare: decimal(t.driverPayoutAmount),
          companyShare: decimal(t.companyShareAmount),
          completedAt: tripRecord.completedAt!,
        },
      });
    }
  }

  // 6. Pending Approval Requests (for ADMIN / LEAD_HEAD / SUPER_ADMIN Approvals Desk)
  const travancore = companiesByKey.get('travancore')!;
  const outsourcedTrip = seededTrips.get('TRP-PD-008')!;

  const outsourcedPayload = {
    tripCode: 'TRP-PD-008',
    driverCode: 'DRV-PD-04',
    outsourcedAmount: 1800,
    payoutAmount: 1800,
    reason: 'Outsourced relief driver evening B2C trip above ₹1,500 threshold',
  };
  await prisma.approvalRequest.upsert({
    where: { id: detUuid('portal-demo:approval:outsourced') },
    update: { payloadJson: outsourcedPayload },
    create: {
      id: detUuid('portal-demo:approval:outsourced'),
      requestType: ApprovalRequestType.OUTSOURCED_PAYOUT,
      targetType: 'TRIP',
      targetId: outsourcedTrip.id,
      requestedById: opsPricesId,
      status: ApprovalStatus.PENDING,
      outsourcedReviewStage: OutsourcedReviewStage.ADMIN_CONFIRMATION,
      outsourcedThreshold: decimal(1500),
      payloadJson: outsourcedPayload,
    },
  });

  const creditLimitPayload = {
    companyName: travancore.companyName,
    previousLimit: 250000,
    creditLimit: 400000,
    newLimit: 400000,
    reason: 'Increased December fleet dispatch volume',
  };
  await prisma.approvalRequest.upsert({
    where: { id: detUuid('portal-demo:approval:credit-limit') },
    update: { payloadJson: creditLimitPayload },
    create: {
      id: detUuid('portal-demo:approval:credit-limit'),
      requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
      targetType: 'COMPANY',
      targetId: travancore.id,
      requestedById: accountsId,
      status: ApprovalStatus.PENDING,
      payloadJson: creditLimitPayload,
    },
  });

  console.log('Portal demo seed completed:');
  console.log(`- Staff (all 6 roles + Ops price variants): ${STAFF_SPECS.length} accounts (*@${DEMO_DOMAIN})`);
  console.log(`- Companies: ${COMPANY_SPECS.length} | Drivers: ${DRIVER_SPECS.length} | Orders & Trips: ${TRIP_SPECS.length}`);
  console.log('- Pending Approvals: 2 (OUTSOURCED_PAYOUT + COMPANY_CREDIT_LIMIT)');
}

seedPortalDemo()
  .catch((err) => {
    console.error('Portal demo seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
