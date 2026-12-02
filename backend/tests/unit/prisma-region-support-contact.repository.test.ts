import type { PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaRegionSupportContactRepository } from '@/modules/support-contacts/repositories/prisma-region-support-contact.repository.js';
import { NotFoundError } from '@/shared/errors/app.error.js';

describe('PrismaRegionSupportContactRepository', () => {
  const kochiRegion = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Kochi',
    code: 'KOCHI',
  };

  let prisma: {
    driver: { findUnique: ReturnType<typeof vi.fn> };
    region: { findFirst: ReturnType<typeof vi.fn> };
    adminRegion: { findMany: ReturnType<typeof vi.fn> };
    admin: { findMany: ReturnType<typeof vi.fn> };
  };
  let repository: PrismaRegionSupportContactRepository;

  beforeEach(() => {
    prisma = {
      driver: { findUnique: vi.fn() },
      region: { findFirst: vi.fn() },
      adminRegion: { findMany: vi.fn() },
      admin: { findMany: vi.fn() },
    };
    repository = new PrismaRegionSupportContactRepository(prisma as unknown as PrismaClient);
  });

  describe('findDriverRegionIds', () => {
    it('returns deduplicated region IDs from assignedRegions and regionId without querying region.findFirst', async () => {
      prisma.driver.findUnique.mockResolvedValue({
        regionId: kochiRegion.id,
        zone: 'Kochi',
        assignedRegions: [
          { regionId: kochiRegion.id },
          { regionId: '22222222-2222-4222-8222-222222222222' },
        ],
      });

      const result = await repository.findDriverRegionIds('driver-1');

      expect(result).toEqual([
        kochiRegion.id,
        '22222222-2222-4222-8222-222222222222',
      ]);
      expect(prisma.region.findFirst).not.toHaveBeenCalled();
    });

    it('falls back to active region matching driver.zone when regionId and assignedRegions are empty', async () => {
      prisma.driver.findUnique.mockResolvedValue({
        regionId: null,
        zone: ' Kochi ',
        assignedRegions: [],
      });
      prisma.region.findFirst.mockResolvedValue({ id: kochiRegion.id });

      const result = await repository.findDriverRegionIds('driver-legacy');

      expect(result).toEqual([kochiRegion.id]);
      expect(prisma.region.findFirst).toHaveBeenCalledWith({
        where: {
          isActive: true,
          OR: [
            { name: { equals: 'Kochi', mode: 'insensitive' } },
            { code: { equals: 'Kochi', mode: 'insensitive' } },
          ],
        },
        select: { id: true },
      });
    });

    it('throws NotFoundError when driver does not exist', async () => {
      prisma.driver.findUnique.mockResolvedValue(null);

      await expect(repository.findDriverRegionIds('missing-driver')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('findAdminsByRegionIds', () => {
    it('falls back to user.phone and user.email when admin contact fields are null', async () => {
      prisma.adminRegion.findMany.mockResolvedValue([
        {
          region: kochiRegion,
          admin: {
            userId: 'admin-1',
            role: 'ADMIN',
            contactPhone: null,
            whatsappOperationsNumber: null,
            contactEmail: null,
            emergencyNumber: null,
            user: {
              fullName: 'Kochi Staff',
              phone: '+919800000010',
              email: 'staff@hired.local',
            },
          },
        },
      ]);

      const rows = await repository.findAdminsByRegionIds([kochiRegion.id]);

      expect(rows).toEqual([
        {
          region: kochiRegion,
          contact: {
            adminId: 'admin-1',
            name: 'Kochi Staff',
            role: 'ADMIN',
            phone: '+919800000010',
            whatsapp: null,
            email: 'staff@hired.local',
            emergencyNumber: null,
          },
        },
      ]);

      const queryArg = prisma.adminRegion.findMany.mock.calls[0][0];
      expect(queryArg.where.admin).toEqual({
        user: { status: 'ACTIVE' },
        OR: [
          { contactPhone: { not: null } },
          { whatsappOperationsNumber: { not: null } },
          { contactEmail: { not: null } },
          { emergencyNumber: { not: null } },
          { user: { phone: { not: null } } },
          { user: { email: { not: '' } } },
        ],
      });
    });

    it('prefers explicit admin contactPhone and contactEmail over user phone and email', async () => {
      prisma.adminRegion.findMany.mockResolvedValue([
        {
          region: kochiRegion,
          admin: {
            userId: 'admin-2',
            role: 'LEAD_HEAD',
            contactPhone: '+919800000099',
            whatsappOperationsNumber: '+919800000098',
            contactEmail: 'ops-kochi@hired.local',
            emergencyNumber: '+919800000097',
            user: {
              fullName: 'Lead Head',
              phone: '+919800000001',
              email: 'personal@hired.local',
            },
          },
        },
      ]);

      const rows = await repository.findAdminsByRegionIds([kochiRegion.id]);

      expect(rows[0].contact).toEqual({
        adminId: 'admin-2',
        name: 'Lead Head',
        role: 'LEAD_HEAD',
        phone: '+919800000099',
        whatsapp: '+919800000098',
        email: 'ops-kochi@hired.local',
        emergencyNumber: '+919800000097',
      });
    });

    it('filters out rows where all contact fields including user.phone and user.email are empty', async () => {
      prisma.adminRegion.findMany.mockResolvedValue([
        {
          region: kochiRegion,
          admin: {
            userId: 'admin-empty',
            role: 'ADMIN',
            contactPhone: '   ',
            whatsappOperationsNumber: null,
            contactEmail: '',
            emergencyNumber: null,
            user: {
              fullName: 'Empty Contact',
              phone: ' ',
              email: '   ',
            },
          },
        },
      ]);

      const rows = await repository.findAdminsByRegionIds([kochiRegion.id]);

      expect(rows).toEqual([]);
    });
  });

  describe('findTripSupportAdminsByRegionIds', () => {
    it('filters regional query to ADMIN, LEAD_HEAD, and OPERATIONS_EXECUTIVE roles', async () => {
      prisma.adminRegion.findMany.mockResolvedValue([]);

      await repository.findTripSupportAdminsByRegionIds([kochiRegion.id]);

      expect(prisma.adminRegion.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            regionId: { in: [kochiRegion.id] },
            region: { isActive: true },
            admin: expect.objectContaining({
              role: { in: ['ADMIN', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'] },
              user: { status: 'ACTIVE' },
            }),
          },
        }),
      );
    });
  });

  describe('findDefaultAdminContact', () => {
    it('maps user.phone/email fallback and orders by ROLE_PRIORITY', async () => {
      prisma.admin.findMany.mockResolvedValue([
        {
          userId: 'ops-1',
          role: 'OPERATIONS_EXECUTIVE',
          contactPhone: null,
          whatsappOperationsNumber: null,
          contactEmail: null,
          emergencyNumber: null,
          user: {
            fullName: 'Ops User',
            phone: '+919800000022',
            email: 'ops@hired.local',
          },
        },
        {
          userId: 'super-1',
          role: 'SUPER_ADMIN',
          contactPhone: null,
          whatsappOperationsNumber: null,
          contactEmail: null,
          emergencyNumber: null,
          user: {
            fullName: 'Super Admin',
            phone: '+919800000011',
            email: 'super@hired.local',
          },
        },
      ]);

      const result = await repository.findDefaultAdminContact();

      expect(result).toEqual({
        adminId: 'super-1',
        name: 'Super Admin',
        role: 'SUPER_ADMIN',
        phone: '+919800000011',
        whatsapp: null,
        email: 'super@hired.local',
        emergencyNumber: null,
      });
    });
  });
});
