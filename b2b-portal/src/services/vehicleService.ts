import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { HTTP_STATUS } from '../constants/httpStatus';
import { API_ERROR_CODES } from '../constants/errorCodes';
import { VEHICLE_STATUS } from '../constants/vehicleConstants';
import { tokenStorage } from './tokenStorage';
import { notifySessionExpired } from './authService';
import { triggerAccountSuspension } from './accountSuspensionManager';
import type {
  CompanyVehicle,
  VehicleCategory,
  VehicleFuelType,
  VehicleTransmission,
} from '../components/dashboard/fleetTypes';

/**
 * Strict request payload defined by the Company Vehicles API specification.
 * Unrecognized fields are strictly rejected by the backend server.
 */
export interface AddVehiclePayload {
  makeAndModel: string;
  registrationNumber: string;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  vehicleType: VehicleCategory;
  isAvailable: boolean;
}

export interface BackendVehicle {
  id: string;
  companyId: string;
  makeAndModel: string;
  registrationNumber: string;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  vehicleType: VehicleCategory;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddVehicleApiResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    vehicle: BackendVehicle;
  };
}

export interface VehicleApiErrorDetail {
  field?: string;
  message: string;
}

export interface VehicleApiErrorPayload {
  code?: string;
  message?: string;
  details?: VehicleApiErrorDetail[] | null;
}

import { AppApiError } from './api/errors';

export class VehicleApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = HTTP_STATUS.BAD_REQUEST,
    code: string = 'VEHICLE_API_ERROR',
    details?: VehicleApiErrorDetail[],
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, details || null, fieldErrors);
    this.name = 'VehicleApiError';
  }
}

/**
 * Maps backend API vehicle schema to frontend CompanyVehicle model.
 */
export function mapBackendVehicleToCompanyVehicle(v: BackendVehicle | any): CompanyVehicle {
  const isAvail =
    v.isAvailable !== undefined
      ? Boolean(v.isAvailable)
      : v.status === VEHICLE_STATUS.AVAILABLE || v.status === 'AVAILABLE';

  return {
    id: v.id || v._id || String(Math.random()),
    registrationNumber: v.registrationNumber || '',
    makeAndModel: v.makeAndModel || '',
    vehicleType: v.vehicleType || 'car',
    transmission: v.transmission || 'automatic',
    fuelType: v.fuelType || 'petrol',
    status: isAvail ? VEHICLE_STATUS.AVAILABLE : VEHICLE_STATUS.ON_TRIP,
    isAvailable: isAvail,
    addedAt: v.createdAt ? v.createdAt.split('T')[0] : (v.addedAt || new Date().toISOString().split('T')[0]),
  };
}

/**
 * Sends a POST request to add a new vehicle to the corporate fleet.
 * Endpoint: POST /api/v1/company/vehicles
 * Headers: Authorization: Bearer <companyAccessToken>, Content-Type: application/json, X-Request-ID: <uuid>
 * 
 * Complies with strict payload validation:
 * - makeAndModel: 2-150 characters, trimmed
 * - registrationNumber: Indian plate format SS-NN-AAA-NNNN, uppercase
 * - transmission: 'automatic' | 'manual'
 * - fuelType: 'diesel' | 'petrol' | 'electric' | 'cng'
 * - vehicleType: 'car' | 'pickup' | 'van' | 'traveller'
 * - isAvailable: boolean
 */
export async function addCompanyVehicleApi(
  payload: AddVehiclePayload,
  explicitToken?: string
): Promise<AddVehicleApiResponse> {
  const token = explicitToken || tokenStorage.getAccessToken();

  if (!token) {
    throw new VehicleApiError(
      'Company Access Token is absent or expired. Please sign in again.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  // Build strictly typed body with only the 6 recognized fields
  const strictBody = {
    makeAndModel: payload.makeAndModel.trim(),
    registrationNumber: payload.registrationNumber.trim().toUpperCase(),
    transmission: payload.transmission,
    fuelType: payload.fuelType,
    vehicleType: payload.vehicleType,
    isAvailable: Boolean(payload.isAvailable),
  };

  const requestId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  console.log('[Vehicle API] POST /api/v1/company/vehicles', strictBody, 'X-Request-ID:', requestId);

  try {
    const response = await fetch(API_ENDPOINTS.COMPANY.VEHICLES, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
        'X-Request-ID': requestId,
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify(strictBody),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data: any = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[Vehicle API] Response (status ' + response.status + '):', data);

    // 1. Success (201 Created)
    if (response.status === HTTP_STATUS.CREATED || (response.ok && data.success !== false)) {
      return data as AddVehicleApiResponse;
    }

    // 2. Handle 400 VALIDATION_ERROR
    if (response.status === HTTP_STATUS.BAD_REQUEST || data.error?.code === API_ERROR_CODES.VALIDATION_ERROR) {
      const fieldErrors: Record<string, string> = {};
      const details: VehicleApiErrorDetail[] = Array.isArray(data.error?.details)
        ? data.error.details
        : [];

      details.forEach((d) => {
        if (d.field && d.message) {
          fieldErrors[d.field] = d.message;
        }
      });

      const message =
        details.length > 0
          ? details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('. ')
          : data.error?.message || data.message || 'Request payload validation failed.';

      throw new VehicleApiError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        data.error?.code || API_ERROR_CODES.VALIDATION_ERROR,
        details,
        fieldErrors
      );
    }

    // 2.5 Handle 403 ACCOUNT_SUSPENDED
    if (response.status === HTTP_STATUS.FORBIDDEN || data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
      const reason = (data.error?.details as any)?.reason || data.error?.message;
      if (data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        triggerAccountSuspension(reason);
      }
      throw new VehicleApiError(
        data.error?.message || 'Your account is suspended. Please contact HireD support.',
        HTTP_STATUS.FORBIDDEN,
        data.error?.code || API_ERROR_CODES.FORBIDDEN
      );
    }

    // 3. Handle 401 UNAUTHORIZED
    if (response.status === HTTP_STATUS.UNAUTHORIZED || data.error?.code === API_ERROR_CODES.UNAUTHORIZED) {
      notifySessionExpired();
      throw new VehicleApiError(
        data.error?.message || 'The Company Access Token is absent, invalid, or expired.',
        HTTP_STATUS.UNAUTHORIZED,
        API_ERROR_CODES.UNAUTHORIZED
      );
    }

    // 4. Handle 409 CONFLICT
    if (response.status === HTTP_STATUS.CONFLICT || data.error?.code === API_ERROR_CODES.CONFLICT) {
      const message =
        data.error?.message ||
        `The registration number "${strictBody.registrationNumber}" is already registered. Registration numbers must be unique across the platform.`;

      throw new VehicleApiError(message, HTTP_STATUS.CONFLICT, API_ERROR_CODES.CONFLICT, undefined, {
        registrationNumber: message,
      });
    }

    // 5. Generic HTTP errors (500, 502, 503, etc.)
    const errorMessage =
      data.error?.message ||
      data.message ||
      `Server returned error ${response.status}: ${response.statusText || 'Unable to register vehicle'}`;

    throw new VehicleApiError(
      errorMessage,
      response.status,
      data.error?.code || 'SERVER_ERROR'
    );
  } catch (err: unknown) {
    if (err instanceof VehicleApiError) {
      throw err;
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new VehicleApiError(
        'Unable to reach the vehicles API server. Please check your network connection or API service status.',
        503,
        'NETWORK_ERROR'
      );
    }

    throw new VehicleApiError(
      (err as Error).message || 'An unexpected error occurred while communicating with the vehicle server.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

export interface GetVehiclesQueryParams {
  page?: number;
  limit?: number;
  isAvailable?: 'true' | 'false';
  vehicleType?: VehicleCategory;
  transmission?: VehicleTransmission;
  fuelType?: VehicleFuelType;
  search?: string;
}

export interface VehiclesPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ListVehiclesApiResponse {
  success: boolean;
  message: string;
  data: {
    vehicles: BackendVehicle[];
    pagination: VehiclesPagination;
  };
}

/**
 * Retrieves the paginated and filtered list of vehicles belonging to the authenticated company.
 * Endpoint: GET /api/v1/company/vehicles
 * Query parameters:
 * - page: integer (default 1, min 1)
 * - limit: integer (default 20, 1-100)
 * - isAvailable: string ('true' | 'false')
 * - vehicleType: string ('sedan' | 'suv' | 'luxury' | 'hatchback' | 'van')
 * - transmission: string ('automatic' | 'manual')
 * - fuelType: string ('diesel' | 'petrol' | 'electric' | 'cng')
 * - search: string (1-150 characters; case-insensitive partial match against make/model or plate)
 */
export async function getCompanyVehiclesApi(
  params: GetVehiclesQueryParams = {},
  explicitToken?: string
): Promise<ListVehiclesApiResponse> {
  const token = explicitToken || tokenStorage.getAccessToken();

  if (!token) {
    throw new VehicleApiError(
      'Company Access Token is absent or expired. Please sign in again.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  const queryParams = new URLSearchParams();

  if (params.page && params.page >= 1) {
    queryParams.set('page', String(params.page));
  }
  if (params.limit && params.limit >= 1) {
    queryParams.set('limit', String(params.limit));
  }
  if (params.isAvailable === 'true' || params.isAvailable === 'false') {
    queryParams.set('isAvailable', params.isAvailable);
  }
  if (params.vehicleType && params.vehicleType !== ('all' as any)) {
    queryParams.set('vehicleType', params.vehicleType);
  }
  if (params.transmission && params.transmission !== ('all' as any)) {
    queryParams.set('transmission', params.transmission);
  }
  if (params.fuelType && params.fuelType !== ('all' as any)) {
    queryParams.set('fuelType', params.fuelType);
  }
  if (params.search && params.search.trim().length > 0) {
    queryParams.set('search', params.search.trim().slice(0, 150));
  }

  const queryString = queryParams.toString();
  const url = queryString
    ? `${API_ENDPOINTS.COMPANY.VEHICLES}?${queryString}`
    : API_ENDPOINTS.COMPANY.VEHICLES;

  console.log('[Vehicle API] GET request to:', url);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
        'ngrok-skip-browser-warning': 'true',
      },
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data: any = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[Vehicle API] GET response received (status ' + response.status + '):', data);

    // 1. Success 200 OK
    if (response.ok && data.success !== false) {
      return data as ListVehiclesApiResponse;
    }

    // 2. Handle 400 VALIDATION_ERROR
    if (response.status === HTTP_STATUS.BAD_REQUEST || data.error?.code === API_ERROR_CODES.VALIDATION_ERROR) {
      const fieldErrors: Record<string, string> = {};
      const details = Array.isArray(data.error?.details) ? data.error.details : [];
      details.forEach((d: any) => {
        if (d.field && d.message) {
          fieldErrors[d.field] = d.message;
        }
      });

      const message =
        details.length > 0
          ? details.map((d: any) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('. ')
          : data.error?.message || data.message || 'Request query validation failed.';

      throw new VehicleApiError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        data.error?.code || API_ERROR_CODES.VALIDATION_ERROR,
        details,
        fieldErrors
      );
    }

    // 2.5 Handle 403 ACCOUNT_SUSPENDED
    if (response.status === HTTP_STATUS.FORBIDDEN || data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
      const reason = (data.error?.details as any)?.reason || data.error?.message;
      if (data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        triggerAccountSuspension(reason);
      }
      throw new VehicleApiError(
        data.error?.message || 'Your account is suspended. Please contact HireD support.',
        HTTP_STATUS.FORBIDDEN,
        data.error?.code || API_ERROR_CODES.FORBIDDEN
      );
    }

    // 3. Handle 401 UNAUTHORIZED
    if (response.status === HTTP_STATUS.UNAUTHORIZED || data.error?.code === API_ERROR_CODES.UNAUTHORIZED) {
      notifySessionExpired();
      throw new VehicleApiError(
        data.error?.message || 'The Company Access Token is absent, invalid, or expired.',
        HTTP_STATUS.UNAUTHORIZED,
        API_ERROR_CODES.UNAUTHORIZED
      );
    }

    // 4. Handle 409 CONFLICT
    if (response.status === HTTP_STATUS.CONFLICT || data.error?.code === API_ERROR_CODES.CONFLICT) {
      throw new VehicleApiError(
        data.error?.message || 'Conflict in vehicle operation.',
        HTTP_STATUS.CONFLICT,
        API_ERROR_CODES.CONFLICT
      );
    }

    // 5. Generic HTTP errors
    const errorMessage =
      data.error?.message ||
      data.message ||
      `Server returned error ${response.status}: ${response.statusText || 'Unable to list vehicles'}`;

    throw new VehicleApiError(
      errorMessage,
      response.status,
      data.error?.code || 'SERVER_ERROR'
    );
  } catch (err: unknown) {
    if (err instanceof VehicleApiError) {
      throw err;
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new VehicleApiError(
        'Unable to reach the vehicles API server. Please check your network connection.',
        503,
        'NETWORK_ERROR'
      );
    }

    throw new VehicleApiError(
      (err as Error).message || 'An unexpected error occurred while fetching vehicles.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

/**
 * Request payload for PATCH /api/v1/company/vehicles/:id.
 * Accepted fields: makeAndModel, registrationNumber, transmission, fuelType, vehicleType, isAvailable.
 * Only fields being changed need to be sent. At least one field is required.
 * Unrecognized or extra fields are strictly rejected with 400 VALIDATION_ERROR.
 */
export interface UpdateVehiclePayload {
  makeAndModel?: string;
  registrationNumber?: string;
  transmission?: VehicleTransmission;
  fuelType?: VehicleFuelType;
  vehicleType?: VehicleCategory;
  isAvailable?: boolean;
}

export interface UpdateVehicleApiResponse {
  success: boolean;
  statusCode?: number;
  message: string;
  data: {
    vehicle: BackendVehicle;
  };
}

/**
 * Updates one or more vehicle fields.
 * Endpoint: PATCH /api/v1/company/vehicles/:id
 * Headers: Authorization: Bearer <companyAccessToken>, Content-Type: application/json
 * 
 * Only fields being changed are sent. Unrecognized fields are omitted.
 * Returns 200 OK and the updated vehicle upon success.
 */
export async function updateCompanyVehicleApi(
  vehicleId: string,
  payload: UpdateVehiclePayload,
  explicitToken?: string
): Promise<UpdateVehicleApiResponse> {
  const token = explicitToken || tokenStorage.getAccessToken();

  if (!token) {
    throw new VehicleApiError(
      'The Company Access Token is absent, invalid, or expired.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  // Build strict body with only recognized, provided fields
  const strictBody: Record<string, any> = {};

  if (payload.makeAndModel !== undefined) {
    strictBody.makeAndModel = payload.makeAndModel.trim();
  }
  if (payload.registrationNumber !== undefined) {
    strictBody.registrationNumber = payload.registrationNumber.trim().toUpperCase();
  }
  if (payload.transmission !== undefined) {
    strictBody.transmission = payload.transmission;
  }
  if (payload.fuelType !== undefined) {
    strictBody.fuelType = payload.fuelType;
  }
  if (payload.vehicleType !== undefined) {
    strictBody.vehicleType = payload.vehicleType;
  }
  if (payload.isAvailable !== undefined) {
    strictBody.isAvailable = Boolean(payload.isAvailable);
  }

  // At least one field is required
  if (Object.keys(strictBody).length === 0) {
    throw new VehicleApiError(
      'At least one vehicle field is required to update.',
      HTTP_STATUS.BAD_REQUEST,
      API_ERROR_CODES.VALIDATION_ERROR
    );
  }

  const url = `${API_ENDPOINTS.COMPANY.VEHICLES}/${encodeURIComponent(vehicleId)}`;
  console.log('[Vehicle API] PATCH request to:', url, strictBody);

  try {
    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify(strictBody),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data: any = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[Vehicle API] PATCH response (status ' + response.status + '):', data);

    // 1. Success (200 OK)
    if (response.ok && data.success !== false) {
      return data as UpdateVehicleApiResponse;
    }

    // 2. Handle 400 VALIDATION_ERROR
    if (response.status === HTTP_STATUS.BAD_REQUEST || data.error?.code === API_ERROR_CODES.VALIDATION_ERROR) {
      const fieldErrors: Record<string, string> = {};
      const details: VehicleApiErrorDetail[] = Array.isArray(data.error?.details)
        ? data.error.details
        : [];

      details.forEach((d) => {
        if (d.field && d.message) {
          fieldErrors[d.field] = d.message;
        }
      });

      const message =
        details.length > 0
          ? details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('. ')
          : data.error?.message || data.message || 'Request payload validation failed.';

      throw new VehicleApiError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        data.error?.code || API_ERROR_CODES.VALIDATION_ERROR,
        details,
        fieldErrors
      );
    }

    // 2.5 Handle 403 ACCOUNT_SUSPENDED
    if (response.status === HTTP_STATUS.FORBIDDEN || data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
      const reason = (data.error?.details as any)?.reason || data.error?.message;
      if (data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        triggerAccountSuspension(reason);
      }
      throw new VehicleApiError(
        data.error?.message || 'Your account is suspended. Please contact HireD support.',
        HTTP_STATUS.FORBIDDEN,
        data.error?.code || API_ERROR_CODES.FORBIDDEN
      );
    }

    // 3. Handle 401 UNAUTHORIZED
    if (response.status === HTTP_STATUS.UNAUTHORIZED || data.error?.code === API_ERROR_CODES.UNAUTHORIZED) {
      notifySessionExpired();
      throw new VehicleApiError(
        data.error?.message || 'The Company Access Token is absent, invalid, or expired.',
        HTTP_STATUS.UNAUTHORIZED,
        API_ERROR_CODES.UNAUTHORIZED
      );
    }

    // 4. Handle 404 NOT_FOUND
    if (response.status === HTTP_STATUS.NOT_FOUND || data.error?.code === API_ERROR_CODES.NOT_FOUND) {
      throw new VehicleApiError(
        data.error?.message || 'The vehicle does not exist, belongs to another company, or was already deleted.',
        HTTP_STATUS.NOT_FOUND,
        API_ERROR_CODES.NOT_FOUND
      );
    }

    // 5. Handle 409 CONFLICT
    if (response.status === HTTP_STATUS.CONFLICT || data.error?.code === API_ERROR_CODES.CONFLICT) {
      const message =
        data.error?.message ||
        `The registration number "${strictBody.registrationNumber || ''}" is already registered. Registration numbers are unique across the platform.`;

      throw new VehicleApiError(message, HTTP_STATUS.CONFLICT, API_ERROR_CODES.CONFLICT, undefined, {
        registrationNumber: message,
      });
    }

    // 6. Generic HTTP errors
    const errorMessage =
      data.error?.message ||
      data.message ||
      `Server returned error ${response.status}: ${response.statusText || 'Unable to update vehicle'}`;

    throw new VehicleApiError(
      errorMessage,
      response.status,
      data.error?.code || 'SERVER_ERROR'
    );
  } catch (err: unknown) {
    if (err instanceof VehicleApiError) {
      throw err;
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new VehicleApiError(
        'Unable to reach the vehicles API server. Please check your network connection.',
        503,
        'NETWORK_ERROR'
      );
    }

    throw new VehicleApiError(
      (err as Error).message || 'An unexpected error occurred while updating the vehicle.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}

/**
 * Sends a DELETE request to soft delete a vehicle from the company fleet.
 * Endpoint: DELETE /api/v1/company/vehicles/:id
 * Headers: Authorization: Bearer <companyAccessToken>
 * 
 * Returns 200 OK with message "Vehicle deleted successfully."
 * The record remains in the database with a deletion timestamp,
 * but is excluded from future list, update, and delete calls.
 */
export async function deleteCompanyVehicleApi(
  vehicleId: string,
  explicitToken?: string
): Promise<{ success: boolean; message: string }> {
  const token = explicitToken || tokenStorage.getAccessToken();

  if (!token) {
    throw new VehicleApiError(
      'The Company Access Token is absent, invalid, or expired.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  const url = `${API_ENDPOINTS.COMPANY.VEHICLES}/${encodeURIComponent(vehicleId)}`;
  console.log('[Vehicle API] DELETE request to:', url);

  try {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
        'ngrok-skip-browser-warning': 'true',
      },
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data: any = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[Vehicle API] DELETE response (status ' + response.status + '):', data);

    // 1. Success (200 OK)
    if (response.ok && data.success !== false) {
      return {
        success: true,
        message: data.message || 'Vehicle deleted successfully.',
      };
    }

    // 2. Handle 400 VALIDATION_ERROR
    if (response.status === HTTP_STATUS.BAD_REQUEST || data.error?.code === API_ERROR_CODES.VALIDATION_ERROR) {
      const details = Array.isArray(data.error?.details) ? data.error.details : [];
      const message =
        details.length > 0
          ? details.map((d: any) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('. ')
          : data.error?.message || data.message || 'Request validation failed for vehicle deletion.';

      throw new VehicleApiError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        data.error?.code || API_ERROR_CODES.VALIDATION_ERROR,
        details
      );
    }

    // 2.5 Handle 403 ACCOUNT_SUSPENDED
    if (response.status === HTTP_STATUS.FORBIDDEN || data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
      const reason = (data.error?.details as any)?.reason || data.error?.message;
      if (data.error?.code === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        triggerAccountSuspension(reason);
      }
      throw new VehicleApiError(
        data.error?.message || 'Your account is suspended. Please contact HireD support.',
        HTTP_STATUS.FORBIDDEN,
        data.error?.code || API_ERROR_CODES.FORBIDDEN
      );
    }

    // 3. Handle 401 UNAUTHORIZED
    if (response.status === HTTP_STATUS.UNAUTHORIZED || data.error?.code === API_ERROR_CODES.UNAUTHORIZED) {
      notifySessionExpired();
      throw new VehicleApiError(
        data.error?.message || 'The Company Access Token is absent, invalid, or expired.',
        HTTP_STATUS.UNAUTHORIZED,
        API_ERROR_CODES.UNAUTHORIZED
      );
    }

    // 4. Handle 404 NOT_FOUND
    if (response.status === HTTP_STATUS.NOT_FOUND || data.error?.code === API_ERROR_CODES.NOT_FOUND) {
      throw new VehicleApiError(
        data.error?.message || 'The vehicle does not exist, belongs to another company, or was already deleted.',
        HTTP_STATUS.NOT_FOUND,
        API_ERROR_CODES.NOT_FOUND
      );
    }

    // 5. Handle 409 CONFLICT
    if (response.status === HTTP_STATUS.CONFLICT || data.error?.code === API_ERROR_CODES.CONFLICT) {
      throw new VehicleApiError(
        data.error?.message || 'Conflict occurred while attempting to delete vehicle.',
        HTTP_STATUS.CONFLICT,
        API_ERROR_CODES.CONFLICT
      );
    }

    // 6. Generic HTTP errors
    throw new VehicleApiError(
      data.error?.message || data.message || `Failed to delete vehicle (${response.status})`,
      response.status,
      data.error?.code || 'DELETE_FAILED'
    );
  } catch (err: unknown) {
    if (err instanceof VehicleApiError) {
      throw err;
    }

    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new VehicleApiError(
        'Unable to reach the vehicles API server. Please check your network connection.',
        503,
        'NETWORK_ERROR'
      );
    }

    throw new VehicleApiError(
      (err as Error).message || 'An unexpected error occurred while deleting the vehicle.',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'UNKNOWN_ERROR'
    );
  }
}



