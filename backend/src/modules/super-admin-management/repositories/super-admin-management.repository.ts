import { Prisma, PrismaClient, Role, UserStatus as PrismaUserStatus } from '@prisma/client';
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

const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN];
const LISTABLE_ADMIN_ROLES: Role[] = [Role.ADMIN];

export class PrismaAdminManagementRepository implements IAdminManagementRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private toRecord(raw: { id: string; fullName: string | null; email: string; phone: string | null; role: Role; status: PrismaUserStatus; createdAt: Date; updatedAt: Date }): AdminRecord {
    return { ...raw, role: raw.role as AdminRole, status: raw.status as UserStatus };
  }

  async findById(id: string): Promise<AdminRecord | null> {
    const record = await this.prisma.user.findFirst({ where: { id, role: { in: ADMIN_ROLES } } });
    return record ? this.toRecord(record) : null;
  }

  async findByEmail(email: string): Promise<AdminRecord | null> {
    const record = await this.prisma.user.findUnique({ where: { email } });
    return record && ADMIN_ROLES.includes(record.role) ? this.toRecord(record) : null;
  }

  async emailExists(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  async findAndCount(query: AdminListQuery): Promise<{ items: AdminRecord[]; total: number }> {
    const where = {
      role: { in: LISTABLE_ADMIN_ROLES },
      ...(query.status === 'INACTIVE'
        ? { status: { not: PrismaUserStatus.ACTIVE } }
        : query.status ? { status: query.status as PrismaUserStatus } : {}),
      ...(query.search ? {
        OR: [
          { email: { contains: query.search, mode: 'insensitive' as const } },
          { phone: { contains: query.search, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, skip: (query.page - 1) * query.limit, take: query.limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.user.count({ where }),
    ]);
    return { items: items.map((item) => this.toRecord(item)), total };
  }

  async create(input: { fullName?: string; email: string; phone?: string; passwordHash: string; role: ManageableAdminRole }): Promise<AdminRecord> {
    try {
      return this.toRecord(await this.prisma.user.create({ data: { ...input, fullName: input.fullName ?? null, phone: input.phone ?? null, status: PrismaUserStatus.ACTIVE, role: input.role as Role } }));
    } catch (error) {
      this.throwPhoneDuplicateError(error);
      throw error;
    }
  }

  async update(id: string, input: { fullName?: string; phone?: string | null }): Promise<AdminRecord> {
    try {
      return this.toRecord(await this.prisma.user.update({ where: { id }, data: input }));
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
      const updated = await tx.user.update({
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
      return this.toRecord(updated);
    });
  }
}
