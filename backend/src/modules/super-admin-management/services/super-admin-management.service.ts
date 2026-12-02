import { randomBytes } from 'node:crypto';
import { BadRequestError, DuplicateError, ForbiddenError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IEmailService } from '../../../shared/utils/email.util.js';
import { IPasswordHasher } from '../../../shared/security/password-hasher.js';
import { UserStatus } from '../../auth/types/auth.types.js';
import {
  AdminListQuery, AdminRecord, AdminResponse, CreateAdminDto, IAdminManagementRepository,
  ISuperAdminManagementService, ManageableAdminRole, UpdateAdminDto, UpdateAdminStatusDto,
} from '../types/super-admin-management.types.js';

export class SuperAdminManagementService implements ISuperAdminManagementService {
  constructor(
    private readonly repository: IAdminManagementRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly emailService: IEmailService
  ) {}

  private resolveCanViewPrices(role: ManageableAdminRole, requested?: boolean): boolean {
    if (role === 'HR') return false;
    if (role === 'OPERATIONS_EXECUTIVE') return Boolean(requested);
    return requested ?? true;
  }

  private async assertValidRegionIds(regionIds?: string[]): Promise<void> {
    if (!regionIds || regionIds.length === 0 || !this.repository.findExistingRegionIds) return;
    const existing = await this.repository.findExistingRegionIds(regionIds);
    const existingSet = new Set(existing);
    const missing = regionIds.filter((id) => !existingSet.has(id));
    if (missing.length > 0) {
      throw new BadRequestError(`Invalid region ID(s): ${missing.join(', ')}`);
    }
  }

  private present(admin: AdminRecord): AdminResponse {
    return {
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName ?? admin.email.split('@')[0],
      phone: admin.phone ?? undefined,
      role: admin.role,
      isSuperAdmin: admin.role === 'SUPER_ADMIN',
      canViewPrices: admin.canViewPrices,
      regionIds: admin.regionIds ?? [],
      regions: admin.regions ?? [],
      isActive: admin.status === UserStatus.ACTIVE,
      status: admin.status === UserStatus.ACTIVE && !admin.hasSignedIn ? 'INVITED' : admin.status,
      createdAt: admin.createdAt.toISOString(),
      updatedAt: admin.updatedAt.toISOString(),
    };
  }

  async listAdmins(query: AdminListQuery) {
    const { items, total } = await this.repository.findAndCount(query);
    return { items: items.map((item) => this.present(item)), page: query.page, limit: query.limit, total };
  }

  async createAdmin(input: CreateAdminDto): Promise<{ admin: AdminResponse; emailDispatched: boolean }> {
    if (await this.repository.emailExists(input.email)) throw new DuplicateError('Staff', 'email', input.email);
    const role: ManageableAdminRole = input.role ?? 'ADMIN';
    if (role === 'LEAD_HEAD' && !input.regionIds?.length) {
      throw new BadRequestError('Assign at least one region to Lead/Head.');
    }
    await this.assertValidRegionIds(input.regionIds);
    const canViewPrices = this.resolveCanViewPrices(role, input.canViewPrices);
    const temporaryPassword = randomBytes(18).toString('base64url');
    const admin = await this.repository.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash: await this.passwordHasher.hash(temporaryPassword),
      role,
      regionIds: input.regionIds ?? [],
      canViewPrices,
    });

    let emailDispatched = false;
    try {
      const result = await this.emailService.sendEmail({
        toEmail: admin.email,
        subject: 'Your HireD staff account',
        textContent: `Your HireD staff account (${role}) has been created. Sign in with email ${admin.email} and temporary password ${temporaryPassword}.`,
        htmlContent: `<p>Your HireD staff account (<strong>${role}</strong>) has been created.</p><p>Email: <strong>${admin.email}</strong><br>Temporary password: <strong>${temporaryPassword}</strong></p>`,
      });
      emailDispatched = result.success;
    } catch { /* Account creation succeeds even if email delivery fails. */ }
    return { admin: this.present(admin), emailDispatched };
  }

  private async manageableTarget(id: string): Promise<AdminRecord> {
    const admin = await this.repository.findById(id);
    if (!admin) throw new NotFoundError('Staff', id);
    if (admin.role === 'SUPER_ADMIN') throw new ForbiddenError('Super-admin accounts cannot be changed through this endpoint.');
    return admin;
  }

  async updateAdmin(id: string, input: UpdateAdminDto): Promise<AdminResponse> {
    const target = await this.manageableTarget(id);
    if (
      input.phone === undefined &&
      input.fullName === undefined &&
      input.role === undefined &&
      input.regionIds === undefined &&
      input.canViewPrices === undefined
    ) {
      throw new BadRequestError('At least one editable field must be provided.');
    }

    await this.assertValidRegionIds(input.regionIds);

    const nextRole = (input.role ?? target.role) as ManageableAdminRole;
    if (nextRole === 'LEAD_HEAD' && (target.role !== nextRole || input.regionIds !== undefined) &&
        !(input.regionIds ?? target.regionIds)?.length) {
      throw new BadRequestError('Assign at least one region to Lead/Head.');
    }
    const nextCanViewPrices =
      input.canViewPrices !== undefined || input.role !== undefined
        ? this.resolveCanViewPrices(nextRole, input.canViewPrices ?? (input.role !== undefined ? undefined : target.canViewPrices))
        : undefined;

    return this.present(
      await this.repository.update(id, {
        ...input,
        ...(nextCanViewPrices !== undefined ? { canViewPrices: nextCanViewPrices } : {}),
      })
    );
  }

  async updateAdminStatus(actorId: string, id: string, input: UpdateAdminStatusDto): Promise<AdminResponse> {
    if (actorId === id) throw new ForbiddenError('You cannot change your own staff status.');
    await this.manageableTarget(id);
    const status = input.isActive ? UserStatus.ACTIVE : UserStatus.DEACTIVATED;
    const updated = await this.repository.updateStatus({
      adminId: id,
      changedByAdminId: actorId,
      status,
      deactivationReason: input.isActive ? undefined : input.deactivationReason,
    });
    return this.present(updated);
  }
}
