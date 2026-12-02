import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import { HTTP_STATUS } from '@/constants/httpStatus';
import { API_ERROR_CODES } from '@/constants/errorCodes';
import { ORDER_STATUS } from '@/constants/orderStatuses';
import {
  type B2BTripCategory,
  type SerializedChecklistItem,
  createDefaultTripCategoryConfig,
  normalizeInternationalPhone,
} from '@/constants/tripCategories';
import { tokenStorage } from './tokenStorage';
import { notifySessionExpired } from './authService';
import { triggerAccountSuspension } from './accountSuspensionManager';
import { apiClient } from './api/apiClient';
import { calculateDistanceAndEta } from '@/utils/distanceUtils';
import type { InlineVehicleInput } from '@/types/vehicle';

/**
 * Native Section 4.8 category fields enabled on POST/PUT trip-requests & drafts.
 */
export const USE_NATIVE_CATEGORY_FIELDS = true;

/**
 * Payload interface for submitting a corporate trip request.
 * Matches the B2B trip-request API contract.
 */
export interface CreateTripRequestPayload {
  category?: B2BTripCategory;
  secondaryVehicleId?: string;
  secondaryVehicleLabel?: string;
  workType?: string;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: SerializedChecklistItem[];
  pickupAddress: string;
  pickupShortName?: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropShortName?: string;
  dropLatitude: number;
  dropLongitude: number;
  distance?: number;
  eta?: number;
  distanceKm?: number;
  etaMinutes?: number;
  estimatedAmount?: number;
  pickupRegionId?: string | null;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or HH:mm:ss
  endDate?: string;
  endTime?: string;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  vehicleId?: string;
  newVehicle?: InlineVehicleInput;
  newSecondaryVehicle?: InlineVehicleInput;
  draft: boolean;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  note?: string;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string;
}

/**
 * Backend Model for a Corporate Trip Request (Order)
 */
export interface TripRequestData {
  id: string;
  code: string;
  status: 'RECEIVED' | 'HELD_FOR_CREDIT_APPROVAL' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | string;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
  pickupRegionId?: string | null;
  pickupRegion?: { id: string; name: string; code: string } | null;
  source: string;
  companyId: string;
  companyName?: string | null;
  category?: B2BTripCategory | string;
  secondaryVehicleId?: string | null;
  secondaryVehicle?: {
    id?: string;
    makeAndModel?: string;
    registrationNumber?: string;
  } | null;
  workType?: string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  customChecklistConfig?: SerializedChecklistItem[] | null;
  pickupAddress: string;
  pickupShortName?: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropShortName?: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt?: string;
  vehicleId?: string;
  vehicleType: string;
  vehicleMakeAndModel?: string | null;
  vehicleNumber?: string | null;
  transmission?: string | null;  // 'automatic' | 'manual' — from the vehicle record
  fuelType?: string | null;
  automatic?: boolean;
  isElectric?: boolean;
  draftVehicleData?: {
    primary?: Partial<InlineVehicleInput> | null;
    secondary?: Partial<InlineVehicleInput> | null;
  } | null;
  contactName?: string | null;
  contactPhone?: string | null;
  additionalPhones?: string[];
  contactEmail?: string | null;
  notes?: string | null;
  distanceKm?: number | null;
  etaMinutes?: number | null;
  tripStatus?: string;
  tripAmount?: number | string | null;
  tripAmout?: number | string | null;
  estimatedAmount?: number | string | null;
  driverName?: string | null;
  driver?: {
    fullName?: string;
    phone?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    avatarUrl?: string;
    rating?: number;
  } | null;
  expenses?: Array<{
    id?: string;
    type?: string;
    amount: number | string;
    description?: string | null;
    status?: string;
    approvedAmount?: number | null;
    rejectionReason?: string | null;
    reviewedAt?: string | null;
    createdAt?: string;
  }>;
  assignment?: {
    tripId?: string;
    tripCode?: string;
    status?: string;
    driver?: {
      id?: string;
      fullName?: string;
      phone?: string;
      vehicleType?: string;
      vehicleNumber?: string;
      rating?: number;
      avatarUrl?: string;
    } | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiValidationErrorDetail {
  field?: string;
  message: string;
}

export interface CreateTripRequestResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    tripRequest: TripRequestData;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface GetTripRequestsQueryParams {
  page?: number;
  limit?: number;
  status?: 'RECEIVED' | 'HELD_FOR_CREDIT_APPROVAL' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | string;
  category?: B2BTripCategory;
  vehicleId?: string;
  date?: string; // YYYY-MM-DD
}

export interface GetTripRequestDetailsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    tripRequest: TripRequestData;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface StatusCounts {
  RECEIVED: number;
  HELD_FOR_CREDIT_APPROVAL?: number;
  ACCEPTED: number;
  DRIVER_ASSIGNED?: number;
  ONGOING?: number;
  REJECTED: number;
  CANCELLED: number;
  COMPLETED?: number;
  PENDING_REVIEW?: number;
  IN_PROGRESS?: number;
}

/**
 * Payload interface for updating an existing submitted trip request (status RECEIVED).
 * All fields are optional. Any provided fields will update the existing request.
 * PUT /api/v1/company/trip-requests/:id
 */
export interface UpdateTripRequestPayload {
  category?: B2BTripCategory;
  secondaryVehicleId?: string;
  secondaryVehicleLabel?: string;
  workType?: string;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: SerializedChecklistItem[];
  pickupAddress?: string;
  pickupShortName?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropShortName?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  distanceKm?: number;
  etaMinutes?: number;
  distance?: number;
  eta?: number | string;
  estimatedAmount?: number;
  pickupRegionId?: string | null;
  date?: string; // YYYY-MM-DD (must be today or future)
  time?: string; // HH:mm or HH:mm:ss
  vehicleId?: string; // UUID of valid company vehicle
  newVehicle?: InlineVehicleInput;
  newSecondaryVehicle?: InlineVehicleInput;
  note?: string; // Max 2000 characters
  notes?: string; // Max 2000 characters
  contactName?: string; // Max 150 characters
  contactPhone?: string; // Max 30 characters
  contactEmail?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
}

/**
 * API Response for updating a submitted trip request.
 * 200 OK
 */
export interface UpdateTripRequestResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    tripRequest: TripRequestData;
  };
  meta?: {
    timestamp?: string;
    requestId?: string;
  };
}

/**
 * API Response for cancelling/deleting an unaccepted submitted trip request (status RECEIVED).
 * Soft delete transitions order status to CANCELLED and returns the updated trip request record.
 * 200 OK
 */
export interface DeleteTripRequestResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    deleted: boolean;
    cancelled?: boolean;
    tripRequest: TripRequestData;
  };
  meta?: {
    timestamp?: string;
    requestId?: string;
  };

}

export interface TripRequestPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts?: StatusCounts;
}

export interface TripRequestPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts?: StatusCounts;
}

export interface ListTripRequestsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    tripRequests: TripRequestData[];
    pagination: TripRequestPagination;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

import { AppApiError } from './api/errors';

export class TripRequestApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = HTTP_STATUS.BAD_REQUEST,
    code: string = 'TRIP_REQUEST_ERROR',
    details: ApiValidationErrorDetail[] | null = null,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, details, fieldErrors);
    this.name = 'TripRequestApiError';
  }
}

/**
 * Helper to parse backend error responses and construct detailed TripRequestApiError
 */
function parseApiError(errorData: unknown, statusCode: number, fallbackMsg: string): never {
  let message = fallbackMsg;
  let code = 'ERROR';
  let details: ApiValidationErrorDetail[] | null = null;
  let reason: string | undefined = undefined;

  if (errorData && typeof errorData === 'object') {
    const errObj = errorData as Record<string, unknown>;

    // Case 1: Standard error wrapper { error: { code, message, details } }
    if (errObj.error && typeof errObj.error === 'object') {
      const nested = errObj.error as Record<string, unknown>;
      if (typeof nested.message === 'string') message = nested.message;
      if (typeof nested.code === 'string') code = nested.code;
      if (Array.isArray(nested.details)) {
        details = nested.details as ApiValidationErrorDetail[];
      } else if (nested.details && typeof nested.details === 'object' && 'reason' in nested.details) {
        reason = String((nested.details as any).reason);
      }
    }
    // Case 2: Direct message or detail { message: string, details?: [] }
    else if (typeof errObj.message === 'string') {
      message = errObj.message;
      if (typeof errObj.code === 'string') code = errObj.code;
      if (Array.isArray(errObj.details)) {
        details = errObj.details as ApiValidationErrorDetail[];
      } else if (errObj.details && typeof errObj.details === 'object' && 'reason' in errObj.details) {
        reason = String((errObj.details as any).reason);
      }
    }
  }

  if (
    code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
    (statusCode === HTTP_STATUS.FORBIDDEN && code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
  ) {
    triggerAccountSuspension(reason || message);
  } else if (statusCode === HTTP_STATUS.UNAUTHORIZED) {
    notifySessionExpired();
  }

  throw new TripRequestApiError(message, statusCode, code, details);
}

interface CategoryPayloadInput {
  category?: B2BTripCategory;
  secondaryVehicleId?: string;
  secondaryVehicleLabel?: string;
  workType?: string;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: SerializedChecklistItem[];
  note?: string;
  notes?: string;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
}

/**
 * Normalizes optional Section 4.8 category & receiver fields across create, update, and draft requests.
 */
function resolveCategoryAndContactFields(
  input: CategoryPayloadInput,
  noteKey: 'note' | 'notes' = 'note'
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const rawUserNote = (input.note ?? input.notes ?? '').trim();

  if (input.category) {
    const base = createDefaultTripCategoryConfig(input.category);
    const config = {
      ...base,
      secondaryVehicleId: input.secondaryVehicleId || '',
      secondaryVehicleLabel: input.secondaryVehicleLabel,
      workType: input.workType || '',
      otpRequired: input.otpRequired ?? base.otpRequired,
      yardRuleRequired: input.yardRuleRequired ?? base.yardRuleRequired,
      customChecklistItems: (input.customChecklistConfig || []).map((item, idx) => ({
        id: `chk-${idx}`,
        label: item.label,
        required: item.required,
      })),
    };

    result.category = config.category;
    if (config.secondaryVehicleId) result.secondaryVehicleId = config.secondaryVehicleId;
    if (config.workType.trim()) result.workType = config.workType.trim();
    result.otpRequired = config.otpRequired;
    result.yardRuleRequired = config.yardRuleRequired;
    if (input.customChecklistConfig && input.customChecklistConfig.length > 0) {
      result.customChecklistConfig = input.customChecklistConfig;
    }
    if (rawUserNote) result[noteKey] = rawUserNote;
  } else if (rawUserNote) {
    result[noteKey] = rawUserNote;
  }

  if (input.contactName && input.contactName.trim().length > 0) {
    result.contactName = input.contactName.trim();
  }
  if (input.contactPhone && input.contactPhone.trim().length > 0) {
    result.contactPhone = normalizeInternationalPhone(input.contactPhone);
  }
  if (input.additionalPhones && input.additionalPhones.length > 0) {
    const cleaned = input.additionalPhones
      .map((p) => normalizeInternationalPhone(p))
      .filter((p) => p.length > 0);
    if (cleaned.length > 0) {
      result.additionalPhones = cleaned;
    }
  }
  if (input.contactEmail !== undefined && input.contactEmail !== null && input.contactEmail.trim().length > 0) {
    result.contactEmail = input.contactEmail.trim();
  }

  return result;
}

/**
 * Submit a new B2B driver order request.
 * POST /api/v1/company/trip-requests
 */
export async function createTripRequestApi(
  payload: CreateTripRequestPayload
): Promise<CreateTripRequestResponse> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in with your corporate credentials to book a driver.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  // Calculate or resolve distance and ETA from payload or coordinates
  const resolvedDistanceKm =
    payload.distanceKm !== undefined
      ? Number(payload.distanceKm)
      : payload.distance !== undefined
        ? Number(payload.distance)
        : undefined;

  const resolvedEtaMinutes =
    payload.etaMinutes !== undefined
      ? Number(payload.etaMinutes)
      : typeof payload.eta === 'number'
        ? payload.eta
        : undefined;

  let distanceKm = resolvedDistanceKm;
  let etaMinutes = resolvedEtaMinutes;

  if (distanceKm === undefined || etaMinutes === undefined) {
    const estimate = calculateDistanceAndEta(
      { lat: Number(payload.pickupLatitude), lng: Number(payload.pickupLongitude) },
      { lat: Number(payload.dropLatitude), lng: Number(payload.dropLongitude) }
    );
    if (distanceKm === undefined) distanceKm = estimate.distanceKm;
    if (etaMinutes === undefined) etaMinutes = estimate.etaMinutes;
  }

  // Sanitize and normalize payload according to API contract
  const requestBody: Record<string, unknown> = {
    pickupAddress: payload.pickupAddress.trim(),
    pickupLatitude: Number(payload.pickupLatitude),
    pickupLongitude: Number(payload.pickupLongitude),
    dropAddress: payload.dropAddress.trim(),
    dropLatitude: Number(payload.dropLatitude),
    dropLongitude: Number(payload.dropLongitude),
    distance: distanceKm,
    eta: etaMinutes,
    date: payload.date.trim(),
    time: payload.time.trim(),
    ...(payload.vehicleId?.trim() ? { vehicleId: payload.vehicleId.trim() } : {}),
    ...(payload.newVehicle ? { newVehicle: payload.newVehicle } : {}),
    ...(payload.newSecondaryVehicle ? { newSecondaryVehicle: payload.newSecondaryVehicle } : {}),
    draft: Boolean(payload.draft),
    ...resolveCategoryAndContactFields(payload, 'note'),
  };

  if (payload.vehicleType !== undefined) {
    requestBody.vehicleType = payload.vehicleType.trim();
  }
  if (payload.automatic !== undefined) {
    requestBody.automatic = Boolean(payload.automatic);
  }
  if (payload.isElectric !== undefined) {
    requestBody.isElectric = Boolean(payload.isElectric);
  }
  if (
    payload.estimatedAmount !== undefined &&
    Number.isFinite(Number(payload.estimatedAmount))
  ) {
    requestBody.estimatedAmount = Number(payload.estimatedAmount);
  }
  if (payload.pickupRegionId) {
    requestBody.pickupRegionId = payload.pickupRegionId;
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(
        responseData,
        response.status,
        response.status === HTTP_STATUS.UNAUTHORIZED
          ? 'Session expired or unauthorized. Please re-authenticate.'
          : 'Failed to submit driver trip request. Please review the form fields.'
      );
    }

    return responseData as CreateTripRequestResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) {
      throw err;
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new TripRequestApiError(
        'Unable to reach backend operations server. Please check your network connection or try again shortly.',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new TripRequestApiError(
      (err as Error).message || 'An unexpected error occurred while submitting your trip request.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

/**
 * List trip requests for the authenticated company.
 * GET /api/v1/company/trip-requests
 */
export async function getTripRequestsApi(
  params?: GetTripRequestsQueryParams,
  customToken?: string
): Promise<ListTripRequestsResponse> {
  const token = customToken || tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  const query = new URLSearchParams();
  if (params?.page !== undefined && params.page !== null) {
    query.append('page', String(params.page));
  }
  if (params?.limit !== undefined && params.limit !== null) {
    query.append('limit', String(params.limit));
  }
  if (params?.status) {
    query.append('status', params.status);
  }
  if (params?.category) {
    query.append('category', params.category);
  }
  if (params?.vehicleId) {
    query.append('vehicleId', params.vehicleId);
  }
  if (params?.date) {
    query.append('date', params.date);
  }

  const queryString = query.toString();
  const url = `${API_ENDPOINTS.TRIP_REQUESTS.BASE}${queryString ? `?${queryString}` : ''}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(
        responseData,
        response.status,
        'Failed to fetch company trip requests list.'
      );
    }

    return responseData as ListTripRequestsResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;
    throw new TripRequestApiError(
      (err as Error).message || 'Error fetching trip requests',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
}

export interface GetVehicleScheduledTripsParams {
  vehicleId: string;
  date: string;
  page?: number;
  limit?: number;
  status?: string;
}

/**
 * Fetch existing scheduled trip requests for a specific vehicle on a given date.
 * GET /api/v1/company/trip-requests?vehicleId=:vehicleId&date=:date&page=:page&limit=:limit
 */
export async function getVehicleScheduledTripsApi(
  params: GetVehicleScheduledTripsParams
): Promise<ListTripRequestsResponse> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  const query = new URLSearchParams();
  query.append('vehicleId', params.vehicleId.trim());
  query.append('date', params.date.trim());
  query.append('page', String(params.page || 1));
  query.append('limit', String(params.limit || 5));
  if (params.status) {
    query.append('status', params.status);
  }

  const url = `${API_ENDPOINTS.TRIP_REQUESTS.BASE}?${query.toString()}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(
        responseData,
        response.status,
        'Failed to fetch vehicle scheduled trips.'
      );
    }

    return responseData as ListTripRequestsResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;
    throw new TripRequestApiError(
      (err as Error).message || 'Error fetching vehicle schedule',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
}

/**
 * Fetch a single trip request details by ID.
 * GET /api/v1/company/trip-requests/:id
 */
export async function getTripRequestByIdApi(
  id: string,
  customToken?: string
): Promise<GetTripRequestDetailsResponse> {
  const token = customToken || tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.BY_ID(id), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(responseData, response.status, `Failed to retrieve trip request #${id}`);
    }

    return responseData as GetTripRequestDetailsResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;
    throw new TripRequestApiError(
      (err as Error).message || 'Error retrieving trip request details',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
}

/**
 * Update an existing submitted trip request (status RECEIVED).
 * Only unaccepted and unassigned requests owned by the authenticated company can be modified.
 * Draft trip requests must be updated via updateDraftTripRequestApi (PUT /api/v1/company/trip-requests/drafts/:id).
 *
 * PUT /api/v1/company/trip-requests/:id
 */
export async function updateTripRequestApi(
  id: string,
  payload: UpdateTripRequestPayload,
  customToken?: string
): Promise<UpdateTripRequestResponse> {
  const token = customToken || tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in with your corporate credentials.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new TripRequestApiError(
      'Valid trip request ID is required for update.',
      HTTP_STATUS.BAD_REQUEST,
      API_ERROR_CODES.VALIDATION_ERROR
    );
  }

  // Sanitize and normalize payload according to API contract (all fields optional)
  const requestBody: Record<string, unknown> = {};

  if (payload.pickupRegionId !== undefined) {
    requestBody.pickupRegionId = payload.pickupRegionId;
  }
  if (payload.pickupAddress !== undefined) {
    requestBody.pickupAddress = payload.pickupAddress.trim();
  }
  if (payload.pickupLatitude !== undefined) {
    requestBody.pickupLatitude = Number(payload.pickupLatitude);
  }
  if (payload.pickupLongitude !== undefined) {
    requestBody.pickupLongitude = Number(payload.pickupLongitude);
  }
  if (payload.dropAddress !== undefined) {
    requestBody.dropAddress = payload.dropAddress.trim();
  }
  if (payload.dropLatitude !== undefined) {
    requestBody.dropLatitude = Number(payload.dropLatitude);
  }
  if (payload.dropLongitude !== undefined) {
    requestBody.dropLongitude = Number(payload.dropLongitude);
  }
  if (payload.distance !== undefined) {
    requestBody.distance = Number(payload.distance);
  } else if (payload.distanceKm !== undefined) {
    requestBody.distance = Number(payload.distanceKm);
  }
  if (payload.eta !== undefined) {
    requestBody.eta = typeof payload.eta === 'number' ? payload.eta : Number(payload.eta) || 0;
  } else if (payload.etaMinutes !== undefined) {
    requestBody.eta = Number(payload.etaMinutes);
  }
  if (payload.date !== undefined) {
    requestBody.date = payload.date.trim();
  }
  if (payload.time !== undefined) {
    requestBody.time = payload.time.trim();
  }
  if (payload.vehicleId?.trim()) {
    requestBody.vehicleId = payload.vehicleId.trim();
  }
  if (payload.newVehicle) {
    requestBody.newVehicle = payload.newVehicle;
  }
  if (payload.newSecondaryVehicle) {
    requestBody.newSecondaryVehicle = payload.newSecondaryVehicle;
  }
  const updateNoteKey = payload.notes !== undefined && payload.note === undefined ? 'notes' : 'note';
  Object.assign(requestBody, resolveCategoryAndContactFields(payload, updateNoteKey));
  if (payload.vehicleType !== undefined) {
    requestBody.vehicleType = payload.vehicleType.trim();
  }
  if (payload.automatic !== undefined) {
    requestBody.automatic = Boolean(payload.automatic);
  }
  if (payload.isElectric !== undefined) {
    requestBody.isElectric = Boolean(payload.isElectric);
  }
  if (
    payload.estimatedAmount !== undefined &&
    Number.isFinite(Number(payload.estimatedAmount))
  ) {
    requestBody.estimatedAmount = Number(payload.estimatedAmount);
  }
  if (payload.pickupRegionId) {
    requestBody.pickupRegionId = payload.pickupRegionId;
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.BY_ID(id.trim()), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(
        responseData,
        response.status,
        response.status === HTTP_STATUS.CONFLICT
          ? 'This vehicle already has a driver request at that time. Choose another vehicle or time.'
          : response.status === HTTP_STATUS.NOT_FOUND
            ? "We couldn't find what you were looking for."
            : response.status === HTTP_STATUS.UNAUTHORIZED
              ? 'Invalid credentials. Please log in again.'
              : `Failed to update trip request #${id}. Please check the information and try again.`
      );
    }

    return responseData as UpdateTripRequestResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new TripRequestApiError(
        'Unable to reach operations server. Please check your network connection.',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new TripRequestApiError(
      (err as Error).message || 'An unexpected error occurred while updating the trip request.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

/**
/**
 * Cancel / Delete an unassigned submitted trip request (status RECEIVED).
 * Soft delete semantics: transitions status to CANCELLED and frees up the vehicle.
 * Requests assigned to a driver or in ACCEPTED/CANCELLED status cannot be cancelled.
 *
 * DELETE /api/v1/company/trip-requests/:id
 */
export async function deleteTripRequestApi(
  id: string,
  customToken?: string
): Promise<DeleteTripRequestResponse> {
  const token = customToken || tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in with your corporate credentials.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new TripRequestApiError(
      'Valid trip request ID is required for cancellation.',
      HTTP_STATUS.BAD_REQUEST,
      API_ERROR_CODES.VALIDATION_ERROR
    );
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.BY_ID(id.trim()), {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(
        responseData,
        response.status,
        response.status === HTTP_STATUS.NOT_FOUND
          ? "We couldn't find what you were looking for."
          : response.status === HTTP_STATUS.UNAUTHORIZED
            ? 'Invalid credentials. Please log in again.'
            : response.status === HTTP_STATUS.BAD_REQUEST
              ? 'Cannot cancel a trip request that has already been assigned to a driver or is not in received status.'
              : `Failed to cancel driver request #${id}.`
      );
    }

    return responseData as DeleteTripRequestResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new TripRequestApiError(
        'Unable to reach operations server. Please check your network connection.',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new TripRequestApiError(
      (err as Error).message || 'An unexpected error occurred while cancelling the trip request.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

/** Semantic alias for deleting/cancelling submitted trip request */
export const cancelTripRequestApi = deleteTripRequestApi;

/* ==========================================================================
   Draft Orders Management API & Local Storage Mirror
   ========================================================================== */

const LOCAL_DRAFTS_KEY = 'hired_b2b_drafts';

export interface SaveDraftPayload {
  category?: B2BTripCategory;
  secondaryVehicleId?: string;
  secondaryVehicleLabel?: string;
  workType?: string;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: SerializedChecklistItem[];
  pickupAddress?: string;
  pickupShortName?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropShortName?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  distanceKm?: number;
  etaMinutes?: number;
  distance?: number;
  eta?: number | string;
  estimatedAmount?: number;
  pickupRegionId?: string | null;
  date?: string;
  time?: string;
  vehicleId?: string;
  newVehicle?: Partial<InlineVehicleInput> | null;
  newSecondaryVehicle?: Partial<InlineVehicleInput> | null;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  notes?: string;
  note?: string;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
}

/**
 * Retrieve cached drafts from browser localStorage.
 */
export function getLocalDrafts(): TripRequestData[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save or update a single draft in localStorage.
 */
export function saveLocalDraft(draft: TripRequestData): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalDrafts();
    const existingIndex = current.findIndex((d) => d.id === draft.id || (d.code && d.code === draft.code));
    let updated: TripRequestData[];
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = { ...updated[existingIndex], ...draft, updatedAt: new Date().toISOString() };
    } else {
      updated = [draft, ...current];
    }
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(updated.slice(0, 50)));
  } catch (err) {
    console.warn('[tripRequestService] Failed to save draft to localStorage:', err);
  }
}

/**
 * Update a draft in localStorage with partial payload.
 */
export function updateLocalDraft(id: string, payload: SaveDraftPayload): TripRequestData {
  const current = getLocalDrafts();
  const existingIndex = current.findIndex((d) => d.id === id);
  const now = new Date().toISOString();

  let target: TripRequestData;
  if (existingIndex >= 0) {
    target = {
      ...current[existingIndex],
      ...(payload.pickupAddress !== undefined ? { pickupAddress: payload.pickupAddress } : {}),
      ...(payload.pickupLatitude !== undefined ? { pickupLatitude: payload.pickupLatitude } : {}),
      ...(payload.pickupLongitude !== undefined ? { pickupLongitude: payload.pickupLongitude } : {}),
      ...(payload.dropAddress !== undefined ? { dropAddress: payload.dropAddress } : {}),
      ...(payload.dropLatitude !== undefined ? { dropLatitude: payload.dropLatitude } : {}),
      ...(payload.dropLongitude !== undefined ? { dropLongitude: payload.dropLongitude } : {}),
      ...(payload.date && payload.time ? { scheduledAt: `${payload.date}T${payload.time}` } : {}),
      ...(payload.vehicleId !== undefined ? { vehicleId: payload.vehicleId } : {}),
      ...(payload.vehicleType !== undefined ? { vehicleType: payload.vehicleType } : {}),
      ...(payload.contactEmail !== undefined ? { contactEmail: payload.contactEmail } : {}),
      ...(payload.newVehicle !== undefined || payload.newSecondaryVehicle !== undefined
        ? {
            draftVehicleData: {
              ...(payload.newVehicle !== undefined ? { primary: payload.newVehicle } : {}),
              ...(payload.newSecondaryVehicle !== undefined ? { secondary: payload.newSecondaryVehicle } : {}),
            },
          }
        : {}),
      transmission: null,
      fuelType: null,
      ...(payload.distance !== undefined ? { distanceKm: payload.distance } : payload.distanceKm !== undefined ? { distanceKm: payload.distanceKm } : {}),
      ...(payload.eta !== undefined ? { etaMinutes: typeof payload.eta === 'number' ? payload.eta : Number(payload.eta) || null } : payload.etaMinutes !== undefined ? { etaMinutes: payload.etaMinutes } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes } : payload.note !== undefined ? { notes: payload.note } : {}),
      updatedAt: now,
    };
    current[existingIndex] = target;
  } else {
    target = {
      id,
      code: `DFT-${Math.floor(1000 + Math.random() * 9000)}`,
      status: ORDER_STATUS.DRAFT,
      source: 'B2B_PORTAL',
      companyId: '',
      pickupAddress: payload.pickupAddress || '',
      pickupLatitude: payload.pickupLatitude ?? 0,
      pickupLongitude: payload.pickupLongitude ?? 0,
      dropAddress: payload.dropAddress || '',
      dropLatitude: payload.dropLatitude ?? 0,
      dropLongitude: payload.dropLongitude ?? 0,
      scheduledAt: payload.date && payload.time ? `${payload.date}T${payload.time}` : undefined,
      vehicleType: payload.vehicleType || '',
      vehicleId: payload.vehicleId,
      contactEmail: payload.contactEmail ?? null,
      transmission: null,
      fuelType: null,
      notes: payload.notes || payload.note || '',
      createdAt: now,
      updatedAt: now,
    };
    current.unshift(target);
  }

  try {
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota
  }

  return target;
}

/**
 * Remove a draft from localStorage.
 */
export function removeLocalDraft(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalDrafts();
    const filtered = current.filter((d) => d.id !== id);
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.warn('[tripRequestService] Failed to remove draft from localStorage:', err);
  }
}

/**
 * Synchronize server drafts into localStorage.
 */
export function syncLocalDrafts(serverDrafts: TripRequestData[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(serverDrafts));
  } catch (err) {
    console.warn('[tripRequestService] Failed to sync drafts to localStorage:', err);
  }
}

export interface GetDraftTripRequestsParams {
  page?: number;
  limit?: number;
  vehicleId?: string;
  date?: string;
}

export interface ListDraftTripRequestsResponse {
  drafts: TripRequestData[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * List all saved draft orders for company.
 * GET /api/v1/company/trip-requests/drafts?page=:page&limit=:limit
 */
export async function getDraftTripRequestsApi(
  params: GetDraftTripRequestsParams = {}
): Promise<ListDraftTripRequestsResponse> {
  const token = tokenStorage.getAccessToken();
  const localDrafts = getLocalDrafts();

  const page = params.page || 1;
  const limit = params.limit || 5;

  if (!token) {
    const total = localDrafts.length;
    const start = (page - 1) * limit;
    const paginated = localDrafts.slice(start, start + limit);
    return {
      drafts: paginated,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  const query = new URLSearchParams();
  query.append('page', String(page));
  query.append('limit', String(limit));
  if (params.vehicleId) query.append('vehicleId', params.vehicleId);
  if (params.date) query.append('date', params.date);

  try {
    const response = await fetch(`${API_ENDPOINTS.TRIP_REQUESTS.DRAFTS}?${query.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (response.ok && responseData?.data) {
      const serverDrafts: TripRequestData[] =
        responseData.data.drafts || responseData.data.tripRequests || [];
      const pagination = responseData.data.pagination || {
        total: serverDrafts.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(serverDrafts.length / limit)),
      };

      syncLocalDrafts(serverDrafts);
      return {
        drafts: serverDrafts,
        pagination,
      };
    }

    const total = localDrafts.length;
    return {
      drafts: localDrafts.slice((page - 1) * limit, page * limit),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  } catch (err) {
    console.warn('[tripRequestService] Fetch drafts API failed, using local drafts cache:', err);
    const total = localDrafts.length;
    return {
      drafts: localDrafts.slice((page - 1) * limit, page * limit),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}

/**
 * Get Trip Request Draft (GET /api/v1/company/trip-requests/drafts/:id)
 * Retrieves a saved DRAFT request owned by the authenticated company.
 */
export async function getDraftTripRequestByIdApi(id: string): Promise<TripRequestData> {
  const token = tokenStorage.getAccessToken();

  if (!token || id.startsWith('draft-')) {
    const local = getLocalDrafts().find((d) => d.id === id);
    if (!local) {
      throw new TripRequestApiError('Draft not found.', HTTP_STATUS.NOT_FOUND, API_ERROR_CODES.NOT_FOUND);
    }
    return local;
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.DRAFT_BY_ID(id), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok || responseData.success === false) {
      parseApiError(responseData, response.status, 'Failed to fetch draft details.');
    }

    const draft = responseData?.data?.tripRequest || responseData?.data?.draft;
    if (!draft) {
      throw new TripRequestApiError('Draft not found.', HTTP_STATUS.NOT_FOUND, API_ERROR_CODES.NOT_FOUND);
    }

    return draft as TripRequestData;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;
    throw new TripRequestApiError(
      (err as Error).message || 'Failed to fetch draft',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
}

/**
 * Submit Draft Trip Request (POST /api/v1/company/trip-requests/drafts/:id/submit)
 * Validates all mandatory trip request fields and promotes the draft status to RECEIVED.
 */
export async function submitDraftTripRequestApi(
  id: string,
  payload?: Partial<CreateTripRequestPayload>
): Promise<TripRequestData> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  const sanitizedBody: Record<string, unknown> = payload ? { ...payload } : {};
  if (payload) {
    delete sanitizedBody.secondaryVehicleLabel;
    if (!USE_NATIVE_CATEGORY_FIELDS) {
      delete sanitizedBody.category;
      delete sanitizedBody.secondaryVehicleId;
      delete sanitizedBody.workType;
      delete sanitizedBody.otpRequired;
      delete sanitizedBody.yardRuleRequired;
      delete sanitizedBody.customChecklistConfig;
    }
    Object.assign(sanitizedBody, resolveCategoryAndContactFields(payload, 'note'));
  }

  const url = API_ENDPOINTS.TRIP_REQUESTS.SUBMIT_DRAFT(id);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(sanitizedBody),
  });

  const isJson = (response.headers.get('content-type') || '').includes('application/json');
  const responseData = isJson ? await response.json().catch(() => ({})) : {};

  if (!response.ok || responseData.success === false) {
    parseApiError(responseData, response.status, 'Failed to submit draft trip request.');
  }

  const tripRequest = responseData?.data?.tripRequest;
  if (!tripRequest) {
    throw new TripRequestApiError('Failed to submit draft.', HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  removeLocalDraft(id);
  return tripRequest as TripRequestData;
}

/**
 * Create a new draft trip request.
 * POST /api/v1/company/trip-requests/drafts
 */
export async function createDraftTripRequestApi(
  payload: SaveDraftPayload
): Promise<TripRequestData> {
  const token = tokenStorage.getAccessToken();
  const draftId = `draft-${Date.now()}`;
  const draftCode = `DFT-${Math.floor(1000 + Math.random() * 9000)}`;

  const draftBody: Record<string, unknown> = { ...payload };
  delete draftBody.secondaryVehicleLabel;
  if (!USE_NATIVE_CATEGORY_FIELDS) {
    delete draftBody.category;
    delete draftBody.secondaryVehicleId;
    delete draftBody.workType;
    delete draftBody.otpRequired;
    delete draftBody.yardRuleRequired;
    delete draftBody.customChecklistConfig;
  }
  Object.assign(draftBody, resolveCategoryAndContactFields(payload, 'notes'));

  const encodedDraftNotes =
    (typeof draftBody.notes === 'string' ? draftBody.notes : undefined) ??
    payload.notes ??
    payload.note ??
    '';

  const localFallbackDraft: TripRequestData = {
    id: draftId,
    code: draftCode,
    status: ORDER_STATUS.DRAFT,
    source: 'B2B_PORTAL',
    companyId: '',
    category: payload.category,
    secondaryVehicleId: payload.secondaryVehicleId ?? null,
    workType: payload.workType ?? null,
    otpRequired: payload.otpRequired ?? null,
    yardRuleRequired: payload.yardRuleRequired ?? null,
    customChecklistConfig: payload.customChecklistConfig ?? null,
    pickupAddress: payload.pickupAddress || '',
    pickupLatitude: payload.pickupLatitude ?? 0,
    pickupLongitude: payload.pickupLongitude ?? 0,
    dropAddress: payload.dropAddress || '',
    dropLatitude: payload.dropLatitude ?? 0,
    dropLongitude: payload.dropLongitude ?? 0,
    scheduledAt: payload.date && payload.time ? `${payload.date}T${payload.time}` : undefined,
    vehicleType: payload.vehicleType || '',
    vehicleId: payload.vehicleId,
    ...(payload.newVehicle || payload.newSecondaryVehicle
      ? {
          draftVehicleData: {
            ...(payload.newVehicle ? { primary: payload.newVehicle } : {}),
            ...(payload.newSecondaryVehicle ? { secondary: payload.newSecondaryVehicle } : {}),
          },
        }
      : {}),
    distanceKm: (payload.distance !== undefined ? Number(payload.distance) : payload.distanceKm) ?? null,
    etaMinutes: (typeof payload.eta === 'number' ? payload.eta : payload.etaMinutes) ?? null,
    transmission: null,
    fuelType: null,
    contactName: payload.contactName ?? null,
    contactPhone: (typeof draftBody.contactPhone === 'string' ? draftBody.contactPhone : payload.contactPhone) ?? null,
    contactEmail: payload.contactEmail ?? null,
    notes: encodedDraftNotes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (!token) {
    saveLocalDraft(localFallbackDraft);
    return localFallbackDraft;
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.DRAFTS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(draftBody),
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (response.ok && responseData?.data?.tripRequest) {
      const createdDraft = responseData.data.tripRequest as TripRequestData;
      saveLocalDraft(createdDraft);
      return createdDraft;
    }

    saveLocalDraft(localFallbackDraft);
    return localFallbackDraft;
  } catch (err) {
    console.warn('[tripRequestService] Server draft creation failed, saved locally:', err);
    saveLocalDraft(localFallbackDraft);
    return localFallbackDraft;
  }
}

/**
 * Update an existing draft trip request.
 * PUT /api/v1/company/trip-requests/drafts/:id
 */
export async function updateDraftTripRequestApi(
  id: string,
  payload: SaveDraftPayload
): Promise<TripRequestData> {
  const token = tokenStorage.getAccessToken();

  const draftBody: Record<string, unknown> = { ...payload };
  delete draftBody.secondaryVehicleLabel;
  if (!USE_NATIVE_CATEGORY_FIELDS) {
    delete draftBody.category;
    delete draftBody.secondaryVehicleId;
    delete draftBody.workType;
    delete draftBody.otpRequired;
    delete draftBody.yardRuleRequired;
    delete draftBody.customChecklistConfig;
  }
  Object.assign(draftBody, resolveCategoryAndContactFields(payload, 'notes'));

  const localPayload: SaveDraftPayload = {
    ...payload,
    ...(typeof draftBody.notes === 'string' ? { notes: draftBody.notes } : {}),
  };

  if (!token || id.startsWith('draft-')) {
    return updateLocalDraft(id, localPayload);
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.DRAFT_BY_ID(id), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(draftBody),
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const responseData = isJson ? await response.json().catch(() => ({})) : {};

    if (response.ok && responseData?.data?.tripRequest) {
      const updatedDraft = responseData.data.tripRequest as TripRequestData;
      saveLocalDraft(updatedDraft);
      return updatedDraft;
    }

    return updateLocalDraft(id, localPayload);
  } catch (err) {
    console.warn('[tripRequestService] Update draft API failed, updating local copy:', err);
    return updateLocalDraft(id, localPayload);
  }
}

/**
 * Delete a draft trip request.
 * DELETE /api/v1/company/trip-requests/drafts/:id
 */
export async function deleteDraftTripRequestApi(id: string): Promise<boolean> {
  removeLocalDraft(id);
  const token = tokenStorage.getAccessToken();

  if (!token || id.startsWith('draft-')) {
    return true;
  }

  try {
    const response = await fetch(API_ENDPOINTS.TRIP_REQUESTS.DRAFT_BY_ID(id), {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    return response.ok;
  } catch (err) {
    console.warn('[tripRequestService] Delete draft API failed:', err);
    return true;
  }
}

export interface ActiveTripAssignment {
  status: 'ASSIGNED' | 'ONGOING' | string;
  driver?: {
    fullName?: string;
    phone?: string;
    rating?: number;
    avatarUrl?: string;
  } | null;
}

export interface ActiveTripApiItem {
  id: string;
  code?: string;
  status?: string;
  category?: B2BTripCategory | string;
  otpRequired?: boolean | null;
  tripStatus?: 'ASSIGNED' | 'ONGOING' | string;
  tripAmount?: number | null;
  amount?: number | null;
  assignment?: ActiveTripAssignment | null;
  driver?: {
    fullName?: string;
    phone?: string;
    rating?: number;
    avatarUrl?: string;
  } | null;
  pickupAddress?: string;
  dropAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropLatitude?: number;
  dropLongitude?: number;
  scheduledAt?: string;
  vehicleId?: string;
  vehicleMakeAndModel?: string;
  vehicleNumber?: string;
  vehicleType?: string;
  transmission?: string;
  fuelType?: string;
  notes?: string;
  distanceKm?: number | null;
  etaMinutes?: number | null;
  vehicle?: {
    id?: string;
    makeAndModel?: string;
    model?: string;
    registrationNumber?: string;
    licensePlate?: string;
    vehicleType?: string;
    transmission?: string;
    fuelType?: string;
  } | null;
  [key: string]: unknown;
}

export interface GetActiveTripsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    activeTrips: ActiveTripApiItem[];
  };
}

/**
 * Fetch trip requests owned by the authenticated company when their linked trip is ASSIGNED or ONGOING.
 * Uses the detail-safe assignment projection (includes trip status, assigned driver name and phone).
 * GET /api/v1/company/trip-requests/active-trips
 */
export async function getActiveTripsApi(
  token?: string | null,
  signal?: AbortSignal
): Promise<GetActiveTripsResponse> {
  const activeToken = token || tokenStorage.getAccessToken();
  if (!activeToken) {
    throw new TripRequestApiError(
      'Authentication required to fetch active trips.',
      HTTP_STATUS.UNAUTHORIZED,
      'AUTH_REQUIRED'
    );
  }

  return apiClient.get<GetActiveTripsResponse>(API_ENDPOINTS.TRIP_REQUESTS.ACTIVE_TRIPS, {
    requiresAuth: true,
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}

export type OtpChannel = 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'B2C_LINK_OTP' | 'NONE';

export function getClosureOtpLabel(category?: string, otpChannel?: OtpChannel): string {
  if (otpChannel === 'YARD_RECEIVER_OTP' || category === 'RETURN') {
    return 'Yard Receiver OTP';
  }
  return 'Delivery OTP';
}

export interface OrderDeliveryOtpData {
  orderId: string;
  orderCode: string;
  category: B2BTripCategory | string;
  otpRequired: boolean;
  otpChannel: OtpChannel;
  deliveryOtp: string | null;
  instructions: string;
  expiresAt?: string | null;
  availableFrom?: string | null;
  reason?: string | null;
}

export interface GetOrderDeliveryOtpResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: OrderDeliveryOtpData;
}

/**
 * Fetch (or generate on demand) the closure OTP for an eligible trip request.
 * GET /api/v1/company/trip-requests/:id/otp
 */
export async function getOrderDeliveryOtpApi(
  id: string,
  token?: string | null
): Promise<OrderDeliveryOtpData> {
  const activeToken = token || tokenStorage.getAccessToken();
  if (!activeToken) {
    throw new TripRequestApiError(
      'Authentication required to fetch closure OTP.',
      HTTP_STATUS.UNAUTHORIZED,
      'AUTH_REQUIRED'
    );
  }

  const res = await apiClient.get<GetOrderDeliveryOtpResponse>(
    API_ENDPOINTS.TRIP_REQUESTS.OTP(id.trim()),
    {
      requiresAuth: true,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }
  );
  return res.data;
}

