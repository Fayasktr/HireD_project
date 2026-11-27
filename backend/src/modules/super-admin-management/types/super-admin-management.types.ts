import { UserStatus } from '../../auth/types/auth.types.js';
import { ManageableStaffRole, StaffRole } from '../../../shared/constants/staff-roles.js';

export type ManageableAdminRole = ManageableStaffRole;
export type AdminRole = StaffRole;

export interface StaffRegionSummary {
  id: string;
  name: string;
  code: string;
}

export interface AdminRecord {
  id: string;
  fullName: string | null;
  email: string;
  phone: string | null;
  role: AdminRole;
  canViewPrices: boolean;
  regionIds: string[];
  regions: StaffRegionSummary[];
  status: UserStatus;
  hasSignedIn: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: UserStatus | 'INACTIVE' | 'INVITED';
  role?: ManageableAdminRole;
  regionId?: string;
}

export interface CreateAdminDto {
  fullName?: string;
  email: string;
  phone?: string | null;
  role?: ManageableAdminRole;
  regionIds?: string[];
  canViewPrices?: boolean;
}

export interface UpdateAdminDto {
  fullName?: string;
  phone?: string | null;
  role?: ManageableAdminRole;
  regionIds?: string[];
  canViewPrices?: boolean;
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
  canViewPrices: boolean;
  regionIds: string[];
  regions: StaffRegionSummary[];
  isActive: boolean;
  status: UserStatus | 'INVITED';
  createdAt: string;
  updatedAt: string;
}

export interface IAdminManagementRepository {
  findById(id: string): Promise<AdminRecord | null>;
  findByEmail(email: string): Promise<AdminRecord | null>;
  emailExists(email: string): Promise<boolean>;
  findExistingRegionIds?(regionIds: string[]): Promise<string[]>;
  findAndCount(query: AdminListQuery): Promise<{ items: AdminRecord[]; total: number }>;
  create(input: {
    fullName?: string;
    email: string;
    phone?: string | null;
    passwordHash: string;
    role: ManageableAdminRole;
    regionIds?: string[];
    canViewPrices?: boolean;
  }): Promise<AdminRecord>;
  update(id: string, input: UpdateAdminDto): Promise<AdminRecord>;
  updateStatus(input: UpdateAdminStatusInput): Promise<AdminRecord>;
}

export interface ISuperAdminManagementService {
  listAdmins(query: AdminListQuery): Promise<{ items: AdminResponse[]; page: number; limit: number; total: number }>;
  createAdmin(input: CreateAdminDto): Promise<{ admin: AdminResponse; emailDispatched: boolean }>;
  updateAdmin(id: string, input: UpdateAdminDto): Promise<AdminResponse>;
  updateAdminStatus(actorId: string, id: string, input: UpdateAdminStatusDto): Promise<AdminResponse>;
}
