export type SupportContact = {
  phone: string;
  whatsapp: string;
  email: string;
};

export type SupportRegionSummary = {
  id: string;
  name: string;
  code: string;
};

export type RegionAdminContact = {
  adminId: string;
  name: string | null;
  role: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  emergencyNumber: string | null;
};

export type RegionalSupportGroup = {
  region: SupportRegionSummary;
  contacts: RegionAdminContact[];
};

export type DriverSupportContactsResult = {
  regions: RegionalSupportGroup[];
  fallback: RegionAdminContact | null;
};
