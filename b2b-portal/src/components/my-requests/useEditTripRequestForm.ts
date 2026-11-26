import { useState, useCallback } from 'react';
import type { TripRequestData } from '@/services/tripRequestService';
import {
  type TripCategoryConfig,
  parseTripCategoryFromApiData,
} from '@/constants/tripCategories';

export interface EditFormState {
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  date: string;
  time: string;
  vehicleId: string;
  note: string;
  categoryConfig?: TripCategoryConfig;
}

export interface EditFormErrors {
  pickupAddress?: string;
  dropAddress?: string;
  date?: string;
  time?: string;
  vehicleId?: string;
  note?: string;
}

export function getTodayLocalDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function parseScheduledAt(scheduledAt?: string): { date: string; time: string } {
  if (!scheduledAt) return { date: '', time: '' };
  try {
    const d = new Date(scheduledAt);
    if (isNaN(d.getTime())) return { date: '', time: '' };
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return { date, time };
  } catch {
    return { date: '', time: '' };
  }
}

export function deriveInitialFormState(raw: TripRequestData): EditFormState {
  const { date, time } = parseScheduledAt(raw.scheduledAt);
  const { config, cleanNotes } = parseTripCategoryFromApiData(raw);
  return {
    pickupAddress: raw.pickupAddress || '',
    pickupLatitude: typeof raw.pickupLatitude === 'number' && !isNaN(raw.pickupLatitude) ? raw.pickupLatitude : 12.9716,
    pickupLongitude: typeof raw.pickupLongitude === 'number' && !isNaN(raw.pickupLongitude) ? raw.pickupLongitude : 77.5946,
    dropAddress: raw.dropAddress || '',
    dropLatitude: typeof raw.dropLatitude === 'number' && !isNaN(raw.dropLatitude) ? raw.dropLatitude : 13.0827,
    dropLongitude: typeof raw.dropLongitude === 'number' && !isNaN(raw.dropLongitude) ? raw.dropLongitude : 80.2707,
    date,
    time,
    vehicleId: raw.vehicleId || '',
    note: cleanNotes,
    categoryConfig: config,
  };
}

export const INITIAL_EMPTY_FORM_STATE: EditFormState = {
  pickupAddress: '',
  pickupLatitude: 12.9716,
  pickupLongitude: 77.5946,
  dropAddress: '',
  dropLatitude: 13.0827,
  dropLongitude: 80.2707,
  date: '',
  time: '',
  vehicleId: '',
  note: '',
};

export function validateEditForm(form: EditFormState): EditFormErrors {
  const errors: EditFormErrors = {};
  const today = getTodayLocalDateStr();

  if (!form.pickupAddress.trim()) {
    errors.pickupAddress = 'Pickup address is required.';
  }
  if (!form.dropAddress.trim()) {
    errors.dropAddress = 'Drop address is required.';
  }
  if (!form.date) {
    errors.date = 'Reporting date is required.';
  } else if (form.date < today) {
    errors.date = 'Reporting date must be today or a future date.';
  }
  if (!form.time) {
    errors.time = 'Reporting time is required.';
  } else if (form.date === today) {
    const now = new Date();
    const [h, m] = form.time.split(':').map(Number);
    if (!isNaN(h) && !isNaN(m)) {
      const selectedMinutes = h * 60 + m;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      if (selectedMinutes <= currentMinutes) {
        errors.time = 'Reporting time must be after the current time for today.';
      }
    }
  }
  if (!form.vehicleId) {
    errors.vehicleId = 'Please select a vehicle from your company fleet.';
  }
  if (form.note && form.note.trim().length > 0) {
    const trimmed = form.note.trim();
    if (trimmed.length < 3) {
      errors.note = 'Special notes must be at least 3 characters.';
    } else if (trimmed.length > 500) {
      errors.note = 'Special notes cannot exceed 500 characters.';
    }
  }
  return errors;
}

/**
 * Custom hook encapsulating trip request edit form state and validation logic.
 * SOLID Principles:
 * - SRP: Exclusively manages form state mutations, validation and error handling.
 * - DIP: Decouples form business logic from UI rendering components.
 */
export function useEditTripRequestForm(initialData?: TripRequestData | null) {
  const [form, setForm] = useState<EditFormState>(() =>
    initialData ? deriveInitialFormState(initialData) : INITIAL_EMPTY_FORM_STATE
  );
  const [errors, setErrors] = useState<EditFormErrors>({});

  const setField = useCallback(<K extends keyof EditFormState>(key: K, value: EditFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }, []);

  const setPickupLocation = useCallback((loc: { address: string; lat: number; lng: number }) => {
    setForm((prev) => ({
      ...prev,
      pickupAddress: loc.address,
      pickupLatitude: loc.lat,
      pickupLongitude: loc.lng,
    }));
    setErrors((prev) => ({ ...prev, pickupAddress: undefined }));
  }, []);

  const setDropLocation = useCallback((loc: { address: string; lat: number; lng: number }) => {
    setForm((prev) => ({
      ...prev,
      dropAddress: loc.address,
      dropLatitude: loc.lat,
      dropLongitude: loc.lng,
    }));
    setErrors((prev) => ({ ...prev, dropAddress: undefined }));
  }, []);

  const resetForm = useCallback((raw?: TripRequestData | null) => {
    if (raw) {
      setForm(deriveInitialFormState(raw));
    } else {
      setForm(INITIAL_EMPTY_FORM_STATE);
    }
    setErrors({});
  }, []);

  const validate = useCallback((): boolean => {
    const validationErrors = validateEditForm(form);
    setErrors(validationErrors);
    return Object.keys(validationErrors).length === 0;
  }, [form]);

  return {
    form,
    errors,
    setField,
    setPickupLocation,
    setDropLocation,
    resetForm,
    validate,
    setErrors,
  };
}
