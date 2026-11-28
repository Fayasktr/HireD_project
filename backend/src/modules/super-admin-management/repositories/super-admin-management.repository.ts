import { Prisma, PrismaClient, AdminRole as PrismaAdminRole, UserStatus as PrismaUserStatus } from '@prisma/client';
import {
  AdminListQuery,
  AdminRecord,
  AdminRole,
  IAdminManagementRepository,
  ManageableAdminRole,
  UpdateAdminDto,
  UpdateAdminStatusInput,
} from '../types/super-admin-management.types.js';
import { UserStatus } from '../../auth/types/auth.types.js';
import { DuplicateError } from '../../../shared/errors/app.error.js';

const ADMIN_ROLES: PrismaAdminRole[] = [
  PrismaAdminRole.SUPER_ADMIN,
  PrismaAdminRole.ADMIN,
  PrismaAdminRole.OPERATIONS_EXECUTIVE,
  PrismaAdminRole.HR,
  PrismaAdminRole.ACCOUNTS,
  PrismaAdminRole.LEAD_HEAD,
];

const LISTABLE_ADMIN_ROLES: PrismaAdminRole[] = [
  PrismaAdminRole.ADMIN,
  PrismaAdminRole.OPERATIONS_EXECUTIVE,
  PrismaAdminRole.HR,
  PrismaAdminRole.ACCOUNTS,
  PrismaAdminRole.LEAD_HEAD,
];

const adminWithUserInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      status: true,
      // Revoked and expired sessions also count as past sign-ins.
      refreshTokens: { select: { id: true }, take: 1 },
      createdAt: true,
      updatedAt: true,
    },
  },
  regions: {
    include: {
      region: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    },
    orderBy: { assignedAt: 'asc' as const },
  },
} satisfies Prisma.AdminInclude;

type AdminWithUser = Prisma.AdminGetPayload<{ include: typeof adminWithUserInclude }>;

export class PrismaAdminManagementRepository implements IAdminManagementRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private toRecord(raw: AdminWithUser): AdminRecord {
    const regions = raw.regions.map((item) => ({
      id: item.region.id,
      name: item.region.name,
      code: item.region.code,
    }));
    return {
      id: raw.user.id,
      fullName: raw.user.fullName,
      email: raw.user.email,
      phone: raw.user.phone,
      role: raw.role as AdminRole,
      canViewPrices: raw.canViewPrices,
      regionIds: regions.map((r) => r.id),
      regions,
      status: raw.user.status as UserStatus,
      hasSignedIn: (raw.user.refreshTokens?.length ?? 0) > 0,
      createdAt: raw.user.createdAt,
      updatedAt: raw.user.updatedAt,
    };
  }

  async findById(id: string): Promise<AdminRecord | null> {
    const record = await this.prisma.admin.findFirst({
      where: { userId: id, role: { in: ADMIN_ROLES } },
      include: adminWithUserInclude,
    });
    return record ? this.toRecord(record) : null;
  }

  async findByEmail(email: string): Promise<AdminRecord | null> {
    const record = await this.prisma.admin.findFirst({
      where: {
        role: { in: ADMIN_ROLES },
        user: { email },
      },
      include: adminWithUserInclude,
    });
    return record ? this.toRecord(record) : null;
  }

  async emailExists(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  async findExistingRegionIds(regionIds: string[]): Promise<string[]> {
    if (regionIds.length === 0) return [];
    const rows = await this.prisma.region.findMany({
      where: { id: { in: regionIds } },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async findAndCount(query: AdminListQuery): Promise<{ items: AdminRecord[]; total: number }> {
    const where: Prisma.AdminWhereInput = {
      role: query.role ? (query.role as PrismaAdminRole) : { in: LISTABLE_ADMIN_ROLES },
      ...(query.regionId ? { regions: { some: { regionId: query.regionId } } } : {}),
      user: {
        ...(query.status === 'INVITED' ? { refreshTokens: { none: {} } } : {}),
        ...(query.status === 'ACTIVE' ? { refreshTokens: { some: {} } } : {}),
        ...(query.status === 'INACTIVE'
          ? { status: { not: PrismaUserStatus.ACTIVE } }
          : query.status
            ? { status: query.status === 'INVITED' ? PrismaUserStatus.ACTIVE : query.status as PrismaUserStatus }
            : {}),
        ...(query.search
          ? {
              OR: [
                { email: { contains: query.search, mode: 'insensitive' as const } },
                { phone: { contains: query.search, mode: 'insensitive' as const } },
                { fullName: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.admin.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: adminWithUserInclude,
      }),
      this.prisma.admin.count({ where }),
    ]);
    return { items: items.map((item) => this.toRecord(item)), total };
  }

  async create(input: {
    fullName?: string;
    email: string;
    phone?: string | null;
    passwordHash: string;
    role: ManageableAdminRole;
    regionIds?: string[];
    canViewPrices?: boolean;
  }): Promise<AdminRecord> {
    try {
      const record = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            fullName: input.fullName ?? null,
            email: input.email,
            phone: input.phone ?? null,
            passwordHash: input.passwordHash,
            status: PrismaUserStatus.ACTIVE,
          },
        });
        return tx.admin.create({
          data: {
            userId: user.id,
            role: input.role as PrismaAdminRole,
            canViewPrices: input.canViewPrices ?? false,
            ...(input.regionIds && input.regionIds.length > 0
              ? {
                  regions: {
                    createMany: {
                      data: input.regionIds.map((regionId) => ({ regionId })),
                    },
                  },
                }
              : {}),
          },
          include: adminWithUserInclude,
        });
      });
      return this.toRecord(record);
    } catch (error) {
      this.throwPhoneDuplicateError(error);
      throw error;
    }
  }

  async update(id: string, input: UpdateAdminDto): Promise<AdminRecord> {
    try {
      const record = await this.prisma.$transaction(async (tx) => {
        if (input.fullName !== undefined || input.phone !== undefined) {
          await tx.user.update({
            where: { id },
            data: {
              ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
              ...(input.phone !== undefined ? { phone: input.phone } : {}),
            },
          });
        }

        if (input.role !== undefined || input.canViewPrices !== undefined) {
          await tx.admin.update({
            where: { userId: id },
            data: {
              ...(input.role !== undefined ? { role: input.role as PrismaAdminRole } : {}),
              ...(input.canViewPrices !== undefined ? { canViewPrices: input.canViewPrices } : {}),
            },
          });
        }

        if (input.regionIds !== undefined) {
          await tx.adminRegion.deleteMany({ where: { adminId: id } });
          if (input.regionIds.length > 0) {
            await tx.adminRegion.createMany({
              data: input.regionIds.map((regionId) => ({ adminId: id, regionId })),
            });
          }
        }

        return tx.admin.findUniqueOrThrow({
          where: { userId: id },
          include: adminWithUserInclude,
        });
      });
      return this.toRecord(record);
    } catch (error) {
      this.throwPhoneDuplicateError(error);
      throw error;
    }
  }

  private throwPhoneDuplicateError(error: unknown): void {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return;
    const targets = Array.isArray(error.meta?.target) ? error.meta.target : [];
    if (targets.includes('phone')) {
      throw new DuplicateError('Staff', 'phone number', 'unique constraint violated', 'A staff member with this phone number already exists.');
    }
  }

  async updateStatus(input: UpdateAdminStatusInput): Promise<AdminRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUniqueOrThrow({
        where: { id: input.adminId },
        select: { status: true },
      });
      await tx.user.update({
        where: { id: input.adminId },
        data: { status: input.status as PrismaUserStatus },
      });
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "admin_status_audits" (
          "admin_id", "changed_by_admin_id", "previous_status", "new_status", "deactivation_reason"
        ) VALUES (
          ${input.adminId}::uuid,
          ${input.changedByAdminId}::uuid,
          ${existing.status}::"UserStatus",
          ${input.status}::"UserStatus",
          ${input.deactivationReason ?? null}
        )
      `);
      if (input.status === UserStatus.DEACTIVATED) {
        await tx.refreshToken.updateMany({
          where: { userId: input.adminId, isRevoked: false },
          data: { isRevoked: true },
        });
      }
      const record = await tx.admin.findUniqueOrThrow({
        where: { userId: input.adminId },
        include: adminWithUserInclude,
      });
      return this.toRecord(record);
    });
  }
}
