/**
 * Canonical B2B Trip Category constants, metadata, validation, and note serialization helpers.
 * Aligned with HireD Phase 2 PRD Section 4.8 (FR-801..FR-804, FR-820, FR-824, FR-830).
 */

import { isValidPhoneNumber } from 'libphonenumber-js';

export const B2B_TRIP_CATEGORIES = [
  'DELIVERY',
  'RETURN',
  'VEHICLE_CHANGE',
  'OTHER_WORKS',
] as const;

export type B2BTripCategory = (typeof B2B_TRIP_CATEGORIES)[number];

export const DEFAULT_B2B_TRIP_CATEGORY: B2BTripCategory = 'DELIVERY';

export const OTHER_WORKS_WORK_TYPE_PRESETS = [
  'Workshop Service',
  'RTO / Emission Check',
  'Detailing & Accessories',
  'Showroom Stock Transfer',
  'Refueling / Maintenance',
] as const;

export const TRIP_CATEGORY_LIMITS = {
  MIN_WORK_TYPE_LENGTH: 2,
  MAX_WORK_TYPE_LENGTH: 120,
  MAX_CHECKLIST_ITEMS: 12,
  MAX_CHECKLIST_LABEL_LENGTH: 120,
  MAX_BACKEND_NOTE_LENGTH: 2000,
} as const;

export type ChecklistStepType = 'checkbox' | 'photo' | 'number' | 'text';

export interface CustomChecklistItem {
  id: string;
  label: string;
  type?: ChecklistStepType;
  required: boolean;
}

export interface SerializedChecklistItem {
  id?: string;
  label: string;
  type?: ChecklistStepType;
  required: boolean;
}

export interface TripCategoryConfig {
  category: B2BTripCategory;
  secondaryVehicleId: string;
  secondaryVehicleLabel?: string;
  workType: string;
  otpRequired: boolean;
  yardRuleRequired: boolean;
  customChecklistItems: CustomChecklistItem[];
}

export interface TripCategoryMetadata {
  id: B2BTripCategory;
  label: string;
  shortTag: string;
  shortDescription: string;
  pickupLabel: string;
  pickupPlaceholder: string;
  dropLabel: string;
  dropPlaceholder: string;
  contactTitle: string;
  contactSubtitle: string;
  contactNamePlaceholder: string;
  contactPhoneHint: string;
  earlyArrivalSummary: string;
  otpSummary: string;
  defaultOtpRequired: boolean;
  defaultYardRuleRequired: boolean;
}

export const TRIP_CATEGORY_META: Record<B2BTripCategory, TripCategoryMetadata> = {
  DELIVERY: {
    id: 'DELIVERY',
    label: 'Delivery',
    shortTag: 'Yard to customer',
    shortDescription: 'Take vehicle from partner yard to delivery point.',
    pickupLabel: 'PARTNER YARD PICKUP',
    pickupPlaceholder: 'Search partner yard or pickup point...',
    dropLabel: 'DELIVERY DESTINATION',
    dropPlaceholder: 'Search customer drop destination...',
    contactTitle: 'Receiver Contact',
    contactSubtitle: 'Receives the 6-digit OTP to confirm vehicle delivery.',
    contactNamePlaceholder: 'e.g., Arjun Menon (Receiver)',
    contactPhoneHint: 'International format required if entered (e.g. +919845011223)',
    earlyArrivalSummary: '30-min early arrival at Partner Yard',
    otpSummary: '6-digit Receiver OTP required',
    defaultOtpRequired: true,
    defaultYardRuleRequired: true,
  },
  RETURN: {
    id: 'RETURN',
    label: 'Return',
    shortTag: 'Customer to yard',
    shortDescription: 'Collect vehicle and return it to your partner yard.',
    pickupLabel: 'COLLECTION POINT PICKUP',
    pickupPlaceholder: 'Search customer collection point...',
    dropLabel: 'PARTNER RETURN YARD',
    dropPlaceholder: 'Search partner return yard...',
    contactTitle: 'Yard Receiver Contact',
    contactSubtitle: 'Yard receiver gets the 6-digit Return OTP shown in the portal.',
    contactNamePlaceholder: 'e.g., Yard Supervisor / Gate In-Charge',
    contactPhoneHint: 'Receives Return closure OTP in E.164 format (e.g. +919845011223)',
    earlyArrivalSummary: '30-min early arrival at Collection Point',
    otpSummary: '6-digit Yard Receiver OTP required',
    defaultOtpRequired: true,
    defaultYardRuleRequired: true,
  },
  VEHICLE_CHANGE: {
    id: 'VEHICLE_CHANGE',
    label: 'Vehicle Change',
    shortTag: 'Dual-vehicle swap',
    shortDescription: 'Swap primary & second vehicle with 4+4 photos and key handover.',
    pickupLabel: 'HANDOVER PICKUP LOCATION',
    pickupPlaceholder: 'Search handover / swap pickup point...',
    dropLabel: 'SWAP DESTINATION',
    dropPlaceholder: 'Search second vehicle / destination point...',
    contactTitle: 'Handover Receiver Contact',
    contactSubtitle: 'Confirms both vehicles swapped and reads the 6-digit OTP.',
    contactNamePlaceholder: 'e.g., Service Advisor / Customer Name',
    contactPhoneHint: 'International format required if entered (e.g. +919845011223)',
    earlyArrivalSummary: '30-min early arrival + 4+4 vehicle photos',
    otpSummary: '6-digit Receiver OTP + key handover',
    defaultOtpRequired: true,
    defaultYardRuleRequired: true,
  },
  OTHER_WORKS: {
    id: 'OTHER_WORKS',
    label: 'Other Works',
    shortTag: 'Service, RTO, or custom',
    shortDescription: 'Service, RTO, detailing, or custom task with optional OTP.',
    pickupLabel: 'SERVICE PICKUP LOCATION',
    pickupPlaceholder: 'Search pickup yard or site location...',
    dropLabel: 'WORK / SERVICE DESTINATION',
    dropPlaceholder: 'Search workshop, RTO, or destination...',
    contactTitle: 'Site / Work Contact',
    contactSubtitle: 'Optional unless Closure OTP is enabled below.',
    contactNamePlaceholder: 'e.g., Service Advisor / Site Coordinator',
    contactPhoneHint: 'International format required if entered (e.g. +919845011223)',
    earlyArrivalSummary: '30-min early arrival rule optional',
    otpSummary: 'Closure OTP optional per work type',
    defaultOtpRequired: false,
    defaultYardRuleRequired: false,
  },
};

export function normalizeB2BTripCategory(raw?: string | null): B2BTripCategory {
  if (!raw) return DEFAULT_B2B_TRIP_CATEGORY;
  const upper = raw.trim().toUpperCase();
  if ((B2B_TRIP_CATEGORIES as readonly string[]).includes(upper)) {
    return upper as B2BTripCategory;
  }
  return DEFAULT_B2B_TRIP_CATEGORY;
}

export function createDefaultTripCategoryConfig(
  category: B2BTripCategory = DEFAULT_B2B_TRIP_CATEGORY
): TripCategoryConfig {
  const meta = TRIP_CATEGORY_META[category];
  return {
    category,
    secondaryVehicleId: '',
    secondaryVehicleLabel: undefined,
    workType: '',
    otpRequired: meta.defaultOtpRequired,
    yardRuleRequired: meta.defaultYardRuleRequired,
    customChecklistItems: [],
  };
}

export function createChecklistItemId(): string {
  return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeChecklistItems(items: CustomChecklistItem[]): SerializedChecklistItem[] {
  return items
    .map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      label: item.label.trim().slice(0, TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_LABEL_LENGTH),
      type: item.type ?? 'checkbox',
      required: Boolean(item.required),
    }))
    .filter((item) => item.label.length > 0)
    .slice(0, TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS);
}

const CATEGORY_NOTE_PREFIX = '[TRIP_CATEGORY_V1:';
const CATEGORY_NOTE_REGEX = /^\[TRIP_CATEGORY_V1:(\{[^\n]*\})\](?:\r?\n|$)/;

interface CompactCategoryNotePayload {
  category: B2BTripCategory;
  secondaryVehicleId?: string;
  secondaryVehicleLabel?: string;
  workType?: string;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  checklist?: SerializedChecklistItem[];
}

function buildCompactCategoryPayload(
  config: TripCategoryConfig
): CompactCategoryNotePayload | null {
  const category = normalizeB2BTripCategory(config.category);
  if (category === 'DELIVERY') {
    return null;
  }

  const compact: CompactCategoryNotePayload = { category };

  if (category === 'VEHICLE_CHANGE') {
    if (config.secondaryVehicleId.trim()) {
      compact.secondaryVehicleId = config.secondaryVehicleId.trim();
    }
    if (config.secondaryVehicleLabel?.trim()) {
      compact.secondaryVehicleLabel = config.secondaryVehicleLabel.trim();
    }
  }

  if (category === 'OTHER_WORKS') {
    if (config.workType.trim()) {
      compact.workType = config.workType.trim().slice(0, TRIP_CATEGORY_LIMITS.MAX_WORK_TYPE_LENGTH);
    }
    compact.otpRequired = Boolean(config.otpRequired);
    compact.yardRuleRequired = Boolean(config.yardRuleRequired);
    const cleanChecklist = sanitizeChecklistItems(config.customChecklistItems);
    if (cleanChecklist.length > 0) {
      compact.checklist = cleanChecklist;
    }
  }

  return compact;
}

/**
 * Serializes Section 4.8 category details alongside user notes safely within backend note limits
 * when native category columns are not yet enabled on the backend API.
 */
export function serializeTripCategoryNote(
  config: TripCategoryConfig,
  userNotes?: string | null
): string | undefined {
  const cleanUserNotes = (userNotes || '').trim();
  const compact = buildCompactCategoryPayload(config);

  if (!compact) {
    return cleanUserNotes.length > 0
      ? cleanUserNotes.slice(0, TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH)
      : undefined;
  }

  const marker = `${CATEGORY_NOTE_PREFIX}${JSON.stringify(compact)}]`;
  if (!cleanUserNotes) {
    return marker.slice(0, TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH);
  }

  const availableForUserNotes = Math.max(
    0,
    TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH - marker.length - 1
  );
  if (availableForUserNotes === 0) {
    return marker.slice(0, TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH);
  }

  return `${marker}\n${cleanUserNotes.slice(0, availableForUserNotes)}`;
}

export interface RawCategoryApiFields {
  category?: string | null;
  secondaryVehicleId?: string | null;
  secondaryVehicle?: {
    id?: string;
    makeAndModel?: string;
    registrationNumber?: string;
  } | null;
  workType?: string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  customChecklistConfig?: Array<{ label: string; required?: boolean }> | null;
  notes?: string | null;
  note?: string | null;
}

export function parseTripCategoryFromApiData(raw: RawCategoryApiFields): {
  config: TripCategoryConfig;
  cleanNotes: string;
} {
  const rawNoteString = (raw.notes ?? raw.note ?? '').trim();
  const match = rawNoteString.match(CATEGORY_NOTE_REGEX);
  let parsedMarker: Partial<CompactCategoryNotePayload> | null = null;
  let cleanNotes = rawNoteString;

  if (match) {
    try {
      const candidate = JSON.parse(match[1]) as Partial<CompactCategoryNotePayload>;
      if (candidate && typeof candidate === 'object') {
        parsedMarker = candidate;
        cleanNotes = rawNoteString.slice(match[0].length).trim();
      }
    } catch {
      // Treat malformed marker as plain text notes rather than dropping content
    }
  }

  const resolvedCategory = raw.category
    ? normalizeB2BTripCategory(raw.category)
    : parsedMarker?.category
      ? normalizeB2BTripCategory(parsedMarker.category)
      : DEFAULT_B2B_TRIP_CATEGORY;

  const base = createDefaultTripCategoryConfig(resolvedCategory);
  const meta = TRIP_CATEGORY_META[resolvedCategory];

  const secondaryVehicleId =
    raw.secondaryVehicleId ||
    raw.secondaryVehicle?.id ||
    parsedMarker?.secondaryVehicleId ||
    '';

  const secondaryVehicleLabel = raw.secondaryVehicle?.makeAndModel
    ? `${raw.secondaryVehicle.makeAndModel}${
        raw.secondaryVehicle.registrationNumber ? ` (${raw.secondaryVehicle.registrationNumber})` : ''
      }`
    : parsedMarker?.secondaryVehicleLabel;

  const rawChecklist = Array.isArray(raw.customChecklistConfig)
    ? raw.customChecklistConfig
    : Array.isArray(parsedMarker?.checklist)
      ? parsedMarker.checklist
      : [];

  const customChecklistItems: CustomChecklistItem[] = rawChecklist
    .filter((entry) => entry && typeof entry.label === 'string' && entry.label.trim().length > 0)
    .slice(0, TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS)
    .map((entry, idx) => ({
      id: (entry as { id?: string }).id?.trim() || `chk-${idx}-${entry.label.trim().slice(0, 8)}`,
      label: entry.label.trim(),
      type: (entry as { type?: ChecklistStepType }).type ?? 'checkbox',
      required: entry.required ?? true,
    }));

  const otpRequired =
    resolvedCategory === 'OTHER_WORKS'
      ? (raw.otpRequired ?? parsedMarker?.otpRequired ?? meta.defaultOtpRequired)
      : true;

  const yardRuleRequired =
    resolvedCategory === 'OTHER_WORKS'
      ? (raw.yardRuleRequired ?? parsedMarker?.yardRuleRequired ?? meta.defaultYardRuleRequired)
      : true;

  return {
    config: {
      ...base,
      secondaryVehicleId,
      secondaryVehicleLabel,
      workType: (raw.workType ?? parsedMarker?.workType ?? '').trim(),
      otpRequired,
      yardRuleRequired,
      customChecklistItems,
    },
    cleanNotes,
  };
}

export interface CategoryValidationErrors {
  secondaryVehicleId?: string;
  workType?: string;
  customChecklist?: string;
  otpRequired?: string;
}

/**
 * Validates all Section 4.8 category invariants uniformly before form submission or draft save.
 */
export function validateTripCategoryConfig(
  config: TripCategoryConfig,
  primaryVehicleId: string,
  _fleetCount?: number,
  options?: {
    secondaryMode?: 'select' | 'new';
    hasInlineSecondary?: boolean;
    primaryPlate?: string;
    secondaryPlate?: string;
  }
): CategoryValidationErrors {
  const errors: CategoryValidationErrors = {};

  if (config.category !== 'OTHER_WORKS' && !config.otpRequired) {
    errors.otpRequired = 'Closure OTP cannot be disabled for this trip category.';
  }

  if (config.category === 'VEHICLE_CHANGE') {
    const isNewSecondary = options?.secondaryMode === 'new';
    if (isNewSecondary) {
      if (!options?.hasInlineSecondary) {
        errors.secondaryVehicleId = 'Enter details for the second vehicle in the swap.';
      } else if (
        options.primaryPlate &&
        options.secondaryPlate &&
        options.primaryPlate === options.secondaryPlate
      ) {
        errors.secondaryVehicleId = 'Second vehicle must differ from the primary vehicle.';
      }
    } else if (!config.secondaryVehicleId) {
      errors.secondaryVehicleId = 'Please select the second vehicle for the swap.';
    } else if (primaryVehicleId && config.secondaryVehicleId === primaryVehicleId) {
      errors.secondaryVehicleId = 'Second vehicle must be different from the primary vehicle.';
    }
  }

  if (config.category === 'OTHER_WORKS') {
    const trimmedWorkType = config.workType.trim();
    if (!trimmedWorkType) {
      errors.workType = 'Work type is required for Other Works trips.';
    } else if (trimmedWorkType.length < TRIP_CATEGORY_LIMITS.MIN_WORK_TYPE_LENGTH) {
      errors.workType = `Work type must be at least ${TRIP_CATEGORY_LIMITS.MIN_WORK_TYPE_LENGTH} characters.`;
    } else if (trimmedWorkType.length > TRIP_CATEGORY_LIMITS.MAX_WORK_TYPE_LENGTH) {
      errors.workType = `Work type cannot exceed ${TRIP_CATEGORY_LIMITS.MAX_WORK_TYPE_LENGTH} characters.`;
    }

    const hasBlankItem = config.customChecklistItems.some((item) => item.label.trim().length === 0);
    if (hasBlankItem) {
      errors.customChecklist = 'Fill in or remove empty custom checklist items before submitting.';
    }
  }

  return errors;
}

/**
 * Strips spaces/hyphens/parentheses so E.164 phone validation matches backend phoneSchema cleanly.
 */
export function normalizeInternationalPhone(rawPhone: string): string {
  return rawPhone.trim().replace(/[\s\-()]/g, '');
}

export function validateRequiredContactName(rawName: string): string | undefined {
  const trimmed = (rawName || '').trim();
  if (!trimmed) {
    return 'Receiver contact person name is required.';
  }
  if (trimmed.length < 2) {
    return 'Contact person name must be at least 2 characters.';
  }
  return undefined;
}

export function validateRequiredContactPhone(rawPhone: string): string | undefined {
  if (!rawPhone || !rawPhone.trim()) {
    return 'Receiver contact phone number is required.';
  }
  const normalized = normalizeInternationalPhone(rawPhone);
  if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
    return 'Enter a valid international phone number (e.g., +91 9845011223).';
  }
  if (normalized.startsWith('+91') && !/^\+91[6-9]\d{9}$/.test(normalized)) {
    return 'Indian phone numbers (+91) must be 10 digits starting with 6, 7, 8, or 9.';
  }
  if (!isValidPhoneNumber(normalized)) {
    return 'Enter a valid international phone number (e.g., +91 9845011223).';
  }
  return undefined;
}

export function validateOptionalContactEmail(rawEmail: string): string | undefined {
  const trimmed = (rawEmail || '').trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return undefined;
}

export function validateAdditionalPhones(
  additionalPhones: string[],
  primaryPhone: string
): string | undefined {
  const nonEmpty = additionalPhones
    .map((p) => normalizeInternationalPhone(p))
    .filter((p) => p.length > 0);
  if (nonEmpty.length === 0) return undefined;

  const seen = new Set<string>();
  const normalizedPrimary = normalizeInternationalPhone(primaryPhone || '');
  if (normalizedPrimary) seen.add(normalizedPrimary);

  for (const phone of nonEmpty) {
    const err = validateRequiredContactPhone(phone);
    if (err) return err;
    if (seen.has(phone)) {
      return 'Alternate phone numbers must be unique and different from the primary phone.';
    }
    seen.add(phone);
  }
  return undefined;
}

export function validateOptionalContactPhone(rawPhone: string): string | undefined {
  if (!rawPhone || !rawPhone.trim()) return undefined;
  const normalized = normalizeInternationalPhone(rawPhone);
  if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
    return 'Phone must include country code in international format (e.g., +919845011223).';
  }
  return undefined;
}
