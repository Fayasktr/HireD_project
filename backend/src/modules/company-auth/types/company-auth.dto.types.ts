export interface CompanyRegionDto {
  id: string;
  name: string;
  code: string;
}

export interface CompanyPublicDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes: string | null;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  isSuspended: boolean;
  mustChangePassword: boolean;
  hasPasskeys?: boolean;
  regions?: CompanyRegionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PasskeyDto {
  id: string;
  deviceName: string;
  deviceType: string;
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}
