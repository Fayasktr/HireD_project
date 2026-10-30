import { UserStatus } from '../../auth/types/auth.types.js';

export type ManageableAdminRole = 'ADMIN';
export type AdminRole = 'SUPER_ADMIN' | 'ADMIN';

export interface AdminRecord {
  id: string;
  fullName: string | null;
  email: string;
  phone: string | null;
  role: AdminRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: UserStatus | 'INACTIVE';
}

export interface CreateAdminDto {
  fullName?: string;
  email: string;
  phone?: string | null;
  role?: ManageableAdminRole;
}

export interface UpdateAdminDto {
  fullName?: string;
  phone?: string | null;
}

export interface UpdateAdminStatusDto {
  isActive: boolean;
  deactivationReason?: string;
}

export interface UpdateAdminStatusInput {
  adminId: string;
  changedByAdminId: string;
  status: UserStatus;
  deactivationReason?: string;
}

export interface AdminResponse {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: AdminRole;
  isSuperAdmin: boolean;
  isActive: boolean;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface IAdminManagementRepository {
  findById(id: string): Promise<AdminRecord | null>;
  findByEmail(email: string): Promise<AdminRecord | null>;
  emailExists(email: string): Promise<boolean>;
  findAndCount(query: AdminListQuery): Promise<{ items: AdminRecord[]; total: number }>;
  create(input: { fullName?: string; email: string; phone?: string | null; passwordHash: string; role: ManageableAdminRole }): Promise<AdminRecord>;
  update(id: string, input: UpdateAdminDto): Promise<AdminRecord>;
  updateStatus(input: UpdateAdminStatusInput): Promise<AdminRecord>;
}

export interface ISuperAdminManagementService {
  listAdmins(query: AdminListQuery): Promise<{ items: AdminResponse[]; page: number; limit: number; total: number }>;
  createAdmin(input: CreateAdminDto): Promise<{ admin: AdminResponse; emailDispatched: boolean }>;
  updateAdmin(id: string, input: UpdateAdminDto): Promise<AdminResponse>;
  updateAdminStatus(actorId: string, id: string, input: UpdateAdminStatusDto): Promise<AdminResponse>;
}
