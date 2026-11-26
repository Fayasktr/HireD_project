import type { PrismaClient } from '@prisma/client';
import { NotFoundError } from '../../../shared/errors/app.error.js';
import type { RegionAdminContact, SupportRegionSummary } from '../types/support-contact.types.js';

export type RegionAdminContactRow = {
  region: SupportRegionSummary;
  contact: RegionAdminContact;
};

export interface RegionSupportContactRepository {
  findDriverRegionIds(driverId: string): Promise<string[]>;
  findAdminsByRegionIds(regionIds: string[]): Promise<RegionAdminContactRow[]>;
  findDefaultAdminContact(): Promise<RegionAdminContact | null>;
}

const ROLE_PRIORITY: Record<string, number> = {
  SUPER_ADMIN: 0,
  ADMIN: 1,
  LEAD_HEAD: 2,
  OPERATIONS_EXECUTIVE: 3,
  ACCOUNTS: 4,
  HR: 5,
};

function cleanValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function hasAnyContactField(contact: RegionAdminContact): boolean {
  return Boolean(contact.phone || contact.whatsapp || contact.email || contact.emergencyNumber);
}

function mapAdminContact(admin: {
  userId: string;
  role: string;
  contactPhone: string | null;
  whatsappOperationsNumber: string | null;
  contactEmail: string | null;
  emergencyNumber: string | null;
  user: { fullName: string | null };
}): RegionAdminContact {
  return {
    adminId: admin.userId,
    name: cleanValue(admin.user.fullName),
    role: admin.role,
    phone: cleanValue(admin.contactPhone),
    whatsapp: cleanValue(admin.whatsappOperationsNumber),
    email: cleanValue(admin.contactEmail),
    emergencyNumber: cleanValue(admin.emergencyNumber),
  };
}

const ADMIN_WITH_CONTACT_WHERE = {
  user: { status: 'ACTIVE' as const },
  OR: [
    { contactPhone: { not: null } },
    { whatsappOperationsNumber: { not: null } },
    { contactEmail: { not: null } },
    { emergencyNumber: { not: null } },
  ],
};

export class PrismaRegionSupportContactRepository implements RegionSupportContactRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findDriverRegionIds(driverId: string): Promise<string[]> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        regionId: true,
        assignedRegions: { select: { regionId: true } },
      },
    });

    if (!driver) {
      throw new NotFoundError('Driver not found');
    }

    const regionIds = new Set<string>();
    for (const entry of driver.assignedRegions) {
      regionIds.add(entry.regionId);
    }
    if (driver.regionId) {
      regionIds.add(driver.regionId);
    }
    return [...regionIds];
  }

  async findAdminsByRegionIds(regionIds: string[]): Promise<RegionAdminContactRow[]> {
    if (regionIds.length === 0) return [];

    const rows = await this.prisma.adminRegion.findMany({
      where: {
        regionId: { in: regionIds },
        region: { isActive: true },
        admin: ADMIN_WITH_CONTACT_WHERE,
      },
      include: {
        region: { select: { id: true, name: true, code: true } },
        admin: {
          select: {
            userId: true,
            role: true,
            contactPhone: true,
            whatsappOperationsNumber: true,
            contactEmail: true,
            emergencyNumber: true,
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: [{ region: { name: 'asc' } }, { assignedAt: 'asc' }],
    });

    return rows
      .map((row) => ({
        region: row.region,
        contact: mapAdminContact(row.admin),
      }))
      .filter((row) => hasAnyContactField(row.contact));
  }

  async findDefaultAdminContact(): Promise<RegionAdminContact | null> {
    const admins = await this.prisma.admin.findMany({
      where: ADMIN_WITH_CONTACT_WHERE,
      select: {
        userId: true,
        role: true,
        contactPhone: true,
        whatsappOperationsNumber: true,
        contactEmail: true,
        emergencyNumber: true,
        user: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const candidates = admins
      .map(mapAdminContact)
      .filter(hasAnyContactField)
      .sort((a, b) => (ROLE_PRIORITY[a.role] ?? 99) - (ROLE_PRIORITY[b.role] ?? 99));

    return candidates[0] ?? null;
  }
}
