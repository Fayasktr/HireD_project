import { Prisma, PrismaClient, AdminRole as PrismaAdminRole, UserStatus as PrismaUserStatus } from '@prisma/client';
import {
  AdminListQuery,
  AdminRecord,
  AdminRole,
  IAdminManagementRepository,
  ManageableAdminRole,
  UpdateAdminStatusInput,
} from '../types/super-admin-management.types.js';
import { UserStatus } from '../../auth/types/auth.types.js';
import { DuplicateError } from '../../../shared/errors/app.error.js';

const ADMIN_ROLES: PrismaAdminRole[] = [PrismaAdminRole.SUPER_ADMIN, PrismaAdminRole.ADMIN];
const LISTABLE_ADMIN_ROLES: PrismaAdminRole[] = [PrismaAdminRole.ADMIN];

const adminWithUserInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.AdminInclude;

type AdminWithUser = Prisma.AdminGetPayload<{ include: typeof adminWithUserInclude }>;

export class PrismaAdminManagementRepository implements IAdminManagementRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private toRecord(raw: AdminWithUser): AdminRecord {
    return {
      id: raw.user.id,
      fullName: raw.user.fullName,
      email: raw.user.email,
      phone: raw.user.phone,
      role: raw.role as AdminRole,
      status: raw.user.status as UserStatus,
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

  async findAndCount(query: AdminListQuery): Promise<{ items: AdminRecord[]; total: number }> {
    const where: Prisma.AdminWhereInput = {
      role: { in: LISTABLE_ADMIN_ROLES },
      user: {
        ...(query.status === 'INACTIVE'
          ? { status: { not: PrismaUserStatus.ACTIVE } }
          : query.status
            ? { status: query.status as PrismaUserStatus }
            : {}),
        ...(query.search
          ? {
              OR: [
                { email: { contains: query.search, mode: 'insensitive' as const } },
                { phone: { contains: query.search, mode: 'insensitive' as const } },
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

  async update(id: string, input: { fullName?: string; phone?: string | null }): Promise<AdminRecord> {
    try {
      await this.prisma.user.update({
        where: { id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
        },
      });
      const record = await this.prisma.admin.findUniqueOrThrow({
        where: { userId: id },
        include: adminWithUserInclude,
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
      throw new DuplicateError('Admin', 'phone number', 'unique constraint violated', 'An administrator with this phone number already exists.');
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
