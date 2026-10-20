import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { tokenStorage } from './tokenStorage';

/**
 * Payload interface for submitting a corporate trip request.
 * Matches backend POST /api/v1/company/trip-requests schema.
 */
export interface CreateTripRequestPayload {
  tripType?: string;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or HH:mm:ss
  vehicleType: string;
  automatic: boolean;
  isElectric: boolean;
  draft?: boolean;
  note?: string;
  contactName?: string;
  contactPhone?: string;
}

/**
 * Backend Model for a Corporate Trip Request (Order)
 */
export interface TripRequestData {
  id: string;
  code: string;
  status: 'RECEIVED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | string;
  source: string;
  companyId: string;
  tripType: string;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt?: string;
  vehicleType: string;
  automatic: boolean;
  isElectric: boolean;
  contactName?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
  distanceKm?: number | null;
  etaMinutes?: number | null;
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

export interface ListTripRequestsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    tripRequests: TripRequestData[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export class TripRequestApiError extends Error {
  statusCode: number;
  code: string;
  details: ApiValidationErrorDetail[] | null;

  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'TRIP_REQUEST_ERROR',
    details: ApiValidationErrorDetail[] | null = null
  ) {
    super(message);
    this.name = 'TripRequestApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Helper to parse backend error responses and construct detailed TripRequestApiError
 */
function parseApiError(errorData: unknown, statusCode: number, fallbackMsg: string): never {
  let message = fallbackMsg;
  let code = 'ERROR';
  let details: ApiValidationErrorDetail[] | null = null;

  if (errorData && typeof errorData === 'object') {
    const errObj = errorData as Record<string, unknown>;

    // Case 1: Standard error wrapper { error: { code, message, details } }
    if (errObj.error && typeof errObj.error === 'object') {
      const nested = errObj.error as Record<string, unknown>;
      if (typeof nested.message === 'string') message = nested.message;
      if (typeof nested.code === 'string') code = nested.code;
      if (Array.isArray(nested.details)) {
        details = nested.details as ApiValidationErrorDetail[];
      }
    }
    // Case 2: Direct message or detail { message: string, details?: [] }
    else if (typeof errObj.message === 'string') {
      message = errObj.message;
      if (typeof errObj.code === 'string') code = errObj.code;
      if (Array.isArray(errObj.details)) {
        details = errObj.details as ApiValidationErrorDetail[];
      }
    }
  }

  throw new TripRequestApiError(message, statusCode, code, details);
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
      401,
      'UNAUTHORIZED'
    );
  }

  // Sanitize and normalize payload according to API contract
  const requestBody = {
    tripType: payload.tripType || 'POINT_TO_POINT',
    pickupAddress: payload.pickupAddress.trim(),
    pickupLatitude: Number(payload.pickupLatitude),
    pickupLongitude: Number(payload.pickupLongitude),
    dropAddress: payload.dropAddress.trim(),
    dropLatitude: Number(payload.dropLatitude),
    dropLongitude: Number(payload.dropLongitude),
    date: payload.date.trim(),
    time: payload.time.trim(),
    vehicleType: payload.vehicleType.trim(),
    automatic: Boolean(payload.automatic),
    isElectric: Boolean(payload.isElectric),
    draft: Boolean(payload.draft),
    ...(payload.note && payload.note.trim().length > 0 ? { note: payload.note.trim() } : {}),
    ...(payload.contactName && payload.contactName.trim().length > 0
      ? { contactName: payload.contactName.trim() }
      : {}),
    ...(payload.contactPhone && payload.contactPhone.trim().length > 0
      ? { contactPhone: payload.contactPhone.trim() }
      : {}),
  };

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
        response.status === 401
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
      500,
      'UNKNOWN_ERROR'
    );
  }
}

/**
 * List trip requests for the authenticated company.
 * GET /api/v1/company/trip-requests
 */
export async function getTripRequestsApi(params?: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<ListTripRequestsResponse> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError(
      'Authentication session required. Please log in.',
      401,
      'UNAUTHORIZED'
    );
  }

  const query = new URLSearchParams();
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));
  if (params?.status) query.append('status', params.status);

  const url = `${API_ENDPOINTS.TRIP_REQUESTS.BASE}${query.toString() ? `?${query.toString()}` : ''}`;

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
    throw new TripRequestApiError((err as Error).message || 'Error fetching trip requests', 500);
  }
}

/**
 * Fetch a single trip request details by ID.
 * GET /api/v1/company/trip-requests/:id
 */
export async function getTripRequestByIdApi(id: string): Promise<CreateTripRequestResponse> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    throw new TripRequestApiError('Authentication session required.', 401, 'UNAUTHORIZED');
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

    return responseData as CreateTripRequestResponse;
  } catch (err) {
    if (err instanceof TripRequestApiError) throw err;
    throw new TripRequestApiError((err as Error).message || 'Error retrieving trip request details', 500);
  }
}
