import { randomBytes } from 'node:crypto';
import { BadRequestError, DuplicateError, ForbiddenError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IEmailService } from '../../../shared/utils/email.util.js';
import { IPasswordHasher } from '../../../shared/security/password-hasher.js';
import { UserStatus } from '../../auth/types/auth.types.js';
import {
  AdminListQuery, AdminRecord, AdminResponse, CreateAdminDto, IAdminManagementRepository,
  ISuperAdminManagementService, UpdateAdminDto, UpdateAdminStatusDto,
} from '../types/super-admin-management.types.js';

export class SuperAdminManagementService implements ISuperAdminManagementService {
  constructor(private readonly repository: IAdminManagementRepository, private readonly passwordHasher: IPasswordHasher, private readonly emailService: IEmailService) {}

  private present(admin: AdminRecord): AdminResponse {
    return {
      id: admin.id, email: admin.email, fullName: admin.fullName ?? admin.email.split('@')[0], phone: admin.phone ?? undefined,
      role: admin.role, isSuperAdmin: admin.role === 'SUPER_ADMIN', isActive: admin.status === UserStatus.ACTIVE,
      status: admin.status, createdAt: admin.createdAt.toISOString(), updatedAt: admin.updatedAt.toISOString(),
    };
  }

  async listAdmins(query: AdminListQuery) {
    const { items, total } = await this.repository.findAndCount(query);
    return { items: items.map((item) => this.present(item)), page: query.page, limit: query.limit, total };
  }

  async createAdmin(input: CreateAdminDto): Promise<{ admin: AdminResponse; emailDispatched: boolean }> {
    if (await this.repository.emailExists(input.email)) throw new DuplicateError('Admin', 'email', input.email);
    const temporaryPassword = randomBytes(18).toString('base64url');
    const admin = await this.repository.create({ fullName: input.fullName, email: input.email, phone: input.phone, passwordHash: await this.passwordHasher.hash(temporaryPassword), role: input.role ?? 'ADMIN' });
    let emailDispatched = false;
    try {
      const result = await this.emailService.sendEmail({
        toEmail: admin.email,
        subject: 'Your HireD administrator account',
        textContent: `Your administrator account has been created. Sign in with email ${admin.email} and temporary password ${temporaryPassword}.`,
        htmlContent: `<p>Your administrator account has been created.</p><p>Email: <strong>${admin.email}</strong><br>Temporary password: <strong>${temporaryPassword}</strong></p>`,
      });
      emailDispatched = result.success;
    } catch { /* Account creation succeeds even when the email provider is temporarily unavailable. */ }
    return { admin: this.present(admin), emailDispatched };
  }

  private async manageableTarget(id: string): Promise<AdminRecord> {
    const admin = await this.repository.findById(id);
    if (!admin) throw new NotFoundError('Admin', id);
    if (admin.role === 'SUPER_ADMIN') throw new ForbiddenError('Super-admin accounts cannot be changed through this endpoint.');
    return admin;
  }

  async updateAdmin(id: string, input: UpdateAdminDto): Promise<AdminResponse> {
    await this.manageableTarget(id);
    if (input.phone === undefined && input.fullName === undefined) throw new BadRequestError('At least one editable field must be provided.');
    return this.present(await this.repository.update(id, input));
  }

  async updateAdminStatus(actorId: string, id: string, input: UpdateAdminStatusDto): Promise<AdminResponse> {
    if (actorId === id) throw new ForbiddenError('You cannot change your own administrator status.');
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
