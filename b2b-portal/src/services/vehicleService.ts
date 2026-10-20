import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { tokenStorage } from './tokenStorage';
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

export class VehicleApiError extends Error {
  statusCode?: number;
  code?: string;
  details?: VehicleApiErrorDetail[];
  fieldErrors: Record<string, string>;

  constructor(
    message: string,
    statusCode?: number,
    code?: string,
    details?: VehicleApiErrorDetail[],
    fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = 'VehicleApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Maps backend API vehicle schema to frontend CompanyVehicle model.
 */
export function mapBackendVehicleToCompanyVehicle(v: BackendVehicle): CompanyVehicle {
  return {
    id: v.id,
    registrationNumber: v.registrationNumber,
    makeAndModel: v.makeAndModel,
    vehicleType: v.vehicleType,
    transmission: v.transmission,
    fuelType: v.fuelType,
    status: v.isAvailable ? 'available' : 'on_trip',
    addedAt: v.createdAt ? v.createdAt.split('T')[0] : new Date().toISOString().split('T')[0],
  };
}

/**
 * Sends a POST request to add a new vehicle to the corporate fleet.
 * Endpoint: POST /api/v1/company/vehicles
 * Headers: Authorization: Bearer <companyAccessToken>, Content-Type: application/json
 * 
 * Complies with strict payload validation:
 * - makeAndModel: 2-150 characters, trimmed
 * - registrationNumber: Indian plate format SS-NN-AAA-NNNN, uppercase
 * - transmission: 'automatic' | 'manual'
 * - fuelType: 'diesel' | 'petrol' | 'electric' | 'cng'
 * - vehicleType: 'sedan' | 'suv' | 'luxury' | 'hatchback' | 'van'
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
      401,
      'UNAUTHORIZED'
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

  console.log('[Vehicle API] POST /api/v1/company/vehicles', strictBody);

  try {
    const response = await fetch(API_ENDPOINTS.COMPANY.VEHICLES, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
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
    if (response.status === 201 || (response.ok && data.success !== false)) {
      return data as AddVehicleApiResponse;
    }

    // 2. Handle 400 VALIDATION_ERROR
    if (response.status === 400 || data.error?.code === 'VALIDATION_ERROR') {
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
        400,
        data.error?.code || 'VALIDATION_ERROR',
        details,
        fieldErrors
      );
    }

    // 3. Handle 401 UNAUTHORIZED
    if (response.status === 401 || data.error?.code === 'UNAUTHORIZED') {
      throw new VehicleApiError(
        data.error?.message || 'The Company Access Token is absent, invalid, or expired.',
        401,
        'UNAUTHORIZED'
      );
    }

    // 4. Handle 409 CONFLICT
    if (response.status === 409 || data.error?.code === 'CONFLICT') {
      const message =
        data.error?.message ||
        `The registration number "${strictBody.registrationNumber}" is already registered. Registration numbers must be unique across the platform.`;

      throw new VehicleApiError(message, 409, 'CONFLICT', undefined, {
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
      500,
      'UNKNOWN_ERROR'
    );
  }
}
