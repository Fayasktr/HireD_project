import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { apiClient } from './api/apiClient';
import { TripRequestApiError, AppApiError, type ApiValidationErrorDetail } from './api/errors';

export { TripRequestApiError };
export type { ApiValidationErrorDetail };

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
  vehicleId?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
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
  vehicleId?: string;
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

/**
 * Submit a new B2B driver order request.
 * POST /api/v1/company/trip-requests
 */
export async function createTripRequestApi(
  payload: CreateTripRequestPayload
): Promise<CreateTripRequestResponse> {
  const requestBody: Record<string, unknown> = {
    tripType: payload.tripType || 'POINT_TO_POINT',
    pickupAddress: payload.pickupAddress.trim(),
    pickupLatitude: Number(payload.pickupLatitude),
    pickupLongitude: Number(payload.pickupLongitude),
    dropAddress: payload.dropAddress.trim(),
    dropLatitude: Number(payload.dropLatitude),
    dropLongitude: Number(payload.dropLongitude),
    date: payload.date.trim(),
    time: payload.time.trim(),
    ...(payload.vehicleId ? { vehicleId: payload.vehicleId } : {}),
    ...(payload.draft !== undefined ? { draft: Boolean(payload.draft) } : {}),
    ...(payload.note && payload.note.trim().length > 0 ? { note: payload.note.trim() } : {}),
    ...(payload.contactName && payload.contactName.trim().length > 0
      ? { contactName: payload.contactName.trim() }
      : {}),
    ...(payload.contactPhone && payload.contactPhone.trim().length > 0
      ? { contactPhone: payload.contactPhone.trim() }
      : {}),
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

  try {
    return await apiClient.post<CreateTripRequestResponse>(
      API_ENDPOINTS.TRIP_REQUESTS.BASE,
      requestBody
    );
  } catch (err) {
    if (err instanceof AppApiError) {
      throw new TripRequestApiError(
        err.message,
        err.statusCode,
        err.code,
        err.details,
        err.fieldErrors
      );
    }
    throw err;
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
  try {
    return await apiClient.get<ListTripRequestsResponse>(
      API_ENDPOINTS.TRIP_REQUESTS.BASE,
      { params: params as Record<string, string | number | boolean | undefined> }
    );
  } catch (err) {
    if (err instanceof AppApiError) {
      throw new TripRequestApiError(
        err.message,
        err.statusCode,
        err.code,
        err.details,
        err.fieldErrors
      );
    }
    throw err;
  }
}

/**
 * Fetch a single trip request details by ID.
 * GET /api/v1/company/trip-requests/:id
 */
export async function getTripRequestByIdApi(id: string): Promise<CreateTripRequestResponse> {
  try {
    return await apiClient.get<CreateTripRequestResponse>(
      API_ENDPOINTS.TRIP_REQUESTS.BY_ID(id)
    );
  } catch (err) {
    if (err instanceof AppApiError) {
      throw new TripRequestApiError(
        err.message,
        err.statusCode,
        err.code,
        err.details,
        err.fieldErrors
      );
    }
    throw err;
  }
}

/* ==========================================================================
   Draft Orders Management API & Local Storage Mirror
   ========================================================================== */

const LOCAL_DRAFTS_KEY = 'hired_b2b_drafts';

export interface SaveDraftPayload {
  tripType?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  date?: string;
  time?: string;
  vehicleId?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  notes?: string;
  note?: string;
  contactName?: string;
  contactPhone?: string;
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
      ...(payload.automatic !== undefined ? { automatic: payload.automatic } : {}),
      ...(payload.isElectric !== undefined ? { isElectric: payload.isElectric } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes } : payload.note !== undefined ? { notes: payload.note } : {}),
      updatedAt: now,
    };
    current[existingIndex] = target;
  } else {
    target = {
      id,
      code: `DFT-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'DRAFT',
      source: 'B2B_PORTAL',
      companyId: '',
      tripType: payload.tripType || 'POINT_TO_POINT',
      pickupAddress: payload.pickupAddress || '',
      pickupLatitude: payload.pickupLatitude ?? 0,
      pickupLongitude: payload.pickupLongitude ?? 0,
      dropAddress: payload.dropAddress || '',
      dropLatitude: payload.dropLatitude ?? 0,
      dropLongitude: payload.dropLongitude ?? 0,
      scheduledAt: payload.date && payload.time ? `${payload.date}T${payload.time}` : undefined,
      vehicleType: payload.vehicleType || '',
      vehicleId: payload.vehicleId,
      automatic: Boolean(payload.automatic),
      isElectric: Boolean(payload.isElectric),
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

/**
 * List all saved draft orders for company.
 * GET /api/v1/company/trip-requests?status=DRAFT
 */
export async function getDraftTripRequestsApi(): Promise<TripRequestData[]> {
  const localDrafts = getLocalDrafts();

  try {
    const responseData = await apiClient.get<ListTripRequestsResponse>(
      API_ENDPOINTS.TRIP_REQUESTS.BASE,
      { params: { status: 'DRAFT', limit: 50 } }
    );

    if (responseData?.data?.tripRequests) {
      const serverDrafts: TripRequestData[] = responseData.data.tripRequests;
      syncLocalDrafts(serverDrafts);
      return serverDrafts;
    }

    return localDrafts;
  } catch (err) {
    console.warn('[tripRequestService] Fetch drafts API failed, using local drafts cache:', err);
    return localDrafts;
  }
}

/**
 * Create a new draft trip request.
 * POST /api/v1/company/trip-requests/drafts
 */
export async function createDraftTripRequestApi(
  payload: SaveDraftPayload
): Promise<TripRequestData> {
  const draftId = `draft-${Date.now()}`;
  const draftCode = `DFT-${Math.floor(1000 + Math.random() * 9000)}`;

  const localFallbackDraft: TripRequestData = {
    id: draftId,
    code: draftCode,
    status: 'DRAFT',
    source: 'B2B_PORTAL',
    companyId: '',
    tripType: payload.tripType || 'POINT_TO_POINT',
    pickupAddress: payload.pickupAddress || '',
    pickupLatitude: payload.pickupLatitude ?? 0,
    pickupLongitude: payload.pickupLongitude ?? 0,
    dropAddress: payload.dropAddress || '',
    dropLatitude: payload.dropLatitude ?? 0,
    dropLongitude: payload.dropLongitude ?? 0,
    scheduledAt: payload.date && payload.time ? `${payload.date}T${payload.time}` : undefined,
    vehicleType: payload.vehicleType || '',
    vehicleId: payload.vehicleId,
    automatic: Boolean(payload.automatic),
    isElectric: Boolean(payload.isElectric),
    notes: payload.notes || payload.note || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const responseData = await apiClient.post<{
      success: boolean;
      data: { tripRequest: TripRequestData };
    }>(API_ENDPOINTS.TRIP_REQUESTS.DRAFTS, payload);

    if (responseData?.data?.tripRequest) {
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
  if (id.startsWith('draft-')) {
    return updateLocalDraft(id, payload);
  }

  try {
    const responseData = await apiClient.put<{
      success: boolean;
      data: { tripRequest: TripRequestData };
    }>(API_ENDPOINTS.TRIP_REQUESTS.DRAFT_BY_ID(id), payload);

    if (responseData?.data?.tripRequest) {
      const updatedDraft = responseData.data.tripRequest as TripRequestData;
      saveLocalDraft(updatedDraft);
      return updatedDraft;
    }

    return updateLocalDraft(id, payload);
  } catch (err) {
    console.warn('[tripRequestService] Update draft API failed, updating local copy:', err);
    return updateLocalDraft(id, payload);
  }
}

/**
 * Delete a draft trip request.
 * DELETE /api/v1/company/trip-requests/drafts/:id
 */
export async function deleteDraftTripRequestApi(id: string): Promise<boolean> {
  removeLocalDraft(id);

  if (id.startsWith('draft-')) {
    return true;
  }

  try {
    await apiClient.delete(API_ENDPOINTS.TRIP_REQUESTS.DRAFT_BY_ID(id));
    return true;
  } catch (err) {
    console.warn('[tripRequestService] Delete draft API failed:', err);
    return true;
  }
}

