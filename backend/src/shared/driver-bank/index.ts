export const DRIVER_BANK_VERIFICATION_STATUSES = [
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
] as const;

export type DriverBankVerificationStatus = (typeof DRIVER_BANK_VERIFICATION_STATUSES)[number];

export const DRIVER_BANK_REJECTED_FIELDS = [
  'ACCOUNT_HOLDER_NAME',
  'ACCOUNT_NUMBER',
  'IFSC_CODE',
  'PASSBOOK',
] as const;

export type DriverBankRejectedField = (typeof DRIVER_BANK_REJECTED_FIELDS)[number];

export const ACCOUNT_BANK_REJECTED_FIELDS = [
  'ACCOUNT_HOLDER_NAME',
  'ACCOUNT_NUMBER',
  'IFSC_CODE',
] as const satisfies readonly DriverBankRejectedField[];

export type DriverBankFieldRejectionReasons = Partial<Record<DriverBankRejectedField, string>>;

export interface DriverBankVerificationState {
  verificationStatus: DriverBankVerificationStatus;
  rejectedFields: DriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: DriverBankFieldRejectionReasons | null;
  reviewedAt: Date | null;
}

export function normalizeFieldRejectionReasons(
  value: unknown,
): DriverBankFieldRejectionReasons | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const allowed = new Set<string>(DRIVER_BANK_REJECTED_FIELDS);
  const result: DriverBankFieldRejectionReasons = {};
  for (const [key, reason] of Object.entries(value as Record<string, unknown>)) {
    if (!allowed.has(key) || typeof reason !== 'string') continue;
    const trimmed = reason.trim();
    if (!trimmed) continue;
    result[key as DriverBankRejectedField] = trimmed;
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function normalizeRejectedFields(value: unknown): DriverBankRejectedField[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(DRIVER_BANK_REJECTED_FIELDS);
  return value.filter((item): item is DriverBankRejectedField => typeof item === 'string' && allowed.has(item));
}
