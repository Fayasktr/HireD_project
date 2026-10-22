import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  MapPin,
  Calendar,
  Clock,
  Car,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Check,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { TripRequestData } from '../../services/tripRequestService';
import {
  updateTripRequestApi,
  getTripRequestByIdApi,
  TripRequestApiError,
} from '../../services/tripRequestService';
import { useCompanyVehicles } from '../../hooks/useVehicles';
import { useDashboardCountsActions } from '../../hooks/useDashboardCounts';
import { toast } from '../../store/useToastStore';
import type { TransportationRequestItem } from './myRequestsTypes';
import './editTripRequestModal.css';

export interface EditTripRequestModalProps {
  isOpen: boolean;
  request: TransportationRequestItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface EditFormState {
  pickupAddress: string;
  dropAddress: string;
  date: string;
  time: string;
  vehicleId: string;
  note: string;
}

interface EditFormErrors {
  pickupAddress?: string;
  dropAddress?: string;
  date?: string;
  time?: string;
  vehicleId?: string;
  note?: string;
}

function getTodayLocalDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function parseScheduledAt(scheduledAt?: string): { date: string; time: string } {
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

function deriveInitialFormState(raw: TripRequestData): EditFormState {
  const { date, time } = parseScheduledAt(raw.scheduledAt);
  return {
    pickupAddress: raw.pickupAddress || '',
    dropAddress: raw.dropAddress || '',
    date,
    time,
    vehicleId: raw.vehicleId || '',
    note: raw.notes || '',
  };
}

function validateEditForm(form: EditFormState): EditFormErrors {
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

export const EditTripRequestModal: React.FC<EditTripRequestModalProps> = ({
  isOpen,
  request,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { invalidateCounts } = useDashboardCountsActions();
  const { data: vehicles = [], isLoading: isLoadingVehicles } = useCompanyVehicles();

  const [rawRequest, setRawRequest] = useState<TripRequestData | null>(null);
  const [isFetchingRequest, setIsFetchingRequest] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [form, setForm] = useState<EditFormState>({
    pickupAddress: '',
    dropAddress: '',
    date: '',
    time: '',
    vehicleId: '',
    note: '',
  });
  const [errors, setErrors] = useState<EditFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isVehicleDropdownOpen, setIsVehicleDropdownOpen] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === form.vehicleId) || null;

  useEffect(() => {
    if (!isOpen || !request?.id) return;
    let cancelled = false;
    setIsFetchingRequest(true);
    setFetchError(null);
    setIsSuccess(false);
    setErrors({});

    getTripRequestByIdApi(request.id)
      .then((res) => {
        if (cancelled) return;
        const raw = res?.data?.tripRequest;
        if (raw) {
          setRawRequest(raw);
          setForm(deriveInitialFormState(raw));
        } else {
          setFetchError('Unable to load request details.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setFetchError((err as Error)?.message || 'Failed to fetch request details.');
      })
      .finally(() => {
        if (!cancelled) setIsFetchingRequest(false);
      });

    return () => { cancelled = true; };
  }, [isOpen, request?.id]);

  useEffect(() => {
    if (!isOpen) {
      setRawRequest(null);
      setForm({ pickupAddress: '', dropAddress: '', date: '', time: '', vehicleId: '', note: '' });
      setErrors({});
      setIsSubmitting(false);
      setIsSuccess(false);
      setFetchError(null);
      setIsVehicleDropdownOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const setField = useCallback(<K extends keyof EditFormState>(key: K, value: EditFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawRequest?.id) return;

    const validationErrors = validateEditForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Please fix the highlighted fields before saving.', 'Validation Error');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateTripRequestApi(rawRequest.id, {
        tripType: 'POINT_TO_POINT',
        pickupAddress: form.pickupAddress.trim(),
        pickupLatitude: rawRequest.pickupLatitude ?? 12.9716,
        pickupLongitude: rawRequest.pickupLongitude ?? 77.5946,
        dropAddress: form.dropAddress.trim(),
        dropLatitude: rawRequest.dropLatitude ?? 13.1986,
        dropLongitude: rawRequest.dropLongitude ?? 77.7066,
        date: form.date,
        time: form.time,
        vehicleId: form.vehicleId,
        draft: false,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });

      await queryClient.invalidateQueries({ queryKey: ['tripRequests'] });
      await queryClient.invalidateQueries({ queryKey: ['tripRequestDetails', rawRequest.id] });
      invalidateCounts();

      setIsSuccess(true);
      toast.success(`Request ${rawRequest.code} updated successfully!`, 'Request Updated');
      onSuccess();
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      const message =
        err instanceof TripRequestApiError
          ? err.message
          : (err as Error)?.message || 'Failed to update request. Please try again.';
      toast.error(message, 'Update Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const today = getTodayLocalDateStr();

  return (
    <>
      <div className="etrm-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="etrm-panel" role="dialog" aria-modal="true" aria-labelledby="etrm-title">
        {/* Header */}
        <div className="etrm-header">
          <div className="etrm-header-info">
            <div className="etrm-header-icon">
              <FileText size={18} />
            </div>
            <div>
              <h2 id="etrm-title" className="etrm-title">Edit Trip Request</h2>
              {rawRequest?.code && <p className="etrm-ref-code">{rawRequest.code}</p>}
            </div>
          </div>
          <button type="button" className="etrm-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="etrm-body">
          {isFetchingRequest && (
            <div className="etrm-state-center">
              <Loader2 size={32} className="etrm-spinner" />
              <p className="etrm-state-text">Loading request details&hellip;</p>
            </div>
          )}

          {!isFetchingRequest && fetchError && (
            <div className="etrm-state-center">
              <AlertCircle size={32} className="text-rose-500" />
              <p className="etrm-state-text" style={{ color: '#be123c' }}>{fetchError}</p>
              <button type="button" className="etrm-btn-secondary" onClick={onClose}>Close</button>
            </div>
          )}

          {!isFetchingRequest && !fetchError && isSuccess && (
            <div className="etrm-state-center">
              <CheckCircle2 size={40} className="text-emerald-500" />
              <p className="etrm-state-text" style={{ color: '#065f46', fontWeight: 600 }}>
                Request updated successfully!
              </p>
            </div>
          )}

          {!isFetchingRequest && !fetchError && !isSuccess && rawRequest && (
            <form id="etrm-form" onSubmit={handleSubmit} noValidate>
              <div className="etrm-form-grid">
                {/* Pickup */}
                <div className="etrm-field">
                  <label htmlFor="etrm-pickup" className="etrm-label">
                    <MapPin size={13} className="text-indigo-500" />
                    Pickup Address <span className="etrm-required">*</span>
                  </label>
                  <input
                    id="etrm-pickup"
                    type="text"
                    value={form.pickupAddress}
                    onChange={(e) => setField('pickupAddress', e.target.value)}
                    placeholder="Enter pickup address"
                    className={`etrm-input${errors.pickupAddress ? ' etrm-input-error' : ''}`}
                    disabled={isSubmitting}
                  />
                  {errors.pickupAddress && <span className="etrm-error-msg">{errors.pickupAddress}</span>}
                </div>

                {/* Drop */}
                <div className="etrm-field">
                  <label htmlFor="etrm-drop" className="etrm-label">
                    <MapPin size={13} className="text-emerald-500" />
                    Drop Address <span className="etrm-required">*</span>
                  </label>
                  <input
                    id="etrm-drop"
                    type="text"
                    value={form.dropAddress}
                    onChange={(e) => setField('dropAddress', e.target.value)}
                    placeholder="Enter destination address"
                    className={`etrm-input${errors.dropAddress ? ' etrm-input-error' : ''}`}
                    disabled={isSubmitting}
                  />
                  {errors.dropAddress && <span className="etrm-error-msg">{errors.dropAddress}</span>}
                </div>

                {/* Date + Time */}
                <div className="etrm-row-2col">
                  <div className="etrm-field">
                    <label htmlFor="etrm-date" className="etrm-label">
                      <Calendar size={13} className="text-indigo-500" />
                      Reporting Date <span className="etrm-required">*</span>
                    </label>
                    <input
                      id="etrm-date"
                      type="date"
                      value={form.date}
                      min={today}
                      onChange={(e) => setField('date', e.target.value)}
                      className={`etrm-input${errors.date ? ' etrm-input-error' : ''}`}
                      disabled={isSubmitting}
                    />
                    {errors.date && <span className="etrm-error-msg">{errors.date}</span>}
                  </div>
                  <div className="etrm-field">
                    <label htmlFor="etrm-time" className="etrm-label">
                      <Clock size={13} className="text-indigo-500" />
                      Reporting Time <span className="etrm-required">*</span>
                    </label>
                    <input
                      id="etrm-time"
                      type="time"
                      value={form.time}
                      onChange={(e) => setField('time', e.target.value)}
                      className={`etrm-input${errors.time ? ' etrm-input-error' : ''}`}
                      disabled={isSubmitting}
                    />
                    {errors.time && <span className="etrm-error-msg">{errors.time}</span>}
                  </div>
                </div>

                {/* Vehicle */}
                <div className="etrm-field">
                  <label className="etrm-label">
                    <Car size={13} className="text-indigo-500" />
                    Vehicle <span className="etrm-required">*</span>
                  </label>
                  <div className="etrm-vehicle-dropdown-wrap">
                    <button
                      type="button"
                      className={`etrm-vehicle-trigger${errors.vehicleId ? ' etrm-input-error' : ''}`}
                      onClick={() => setIsVehicleDropdownOpen((p) => !p)}
                      disabled={isSubmitting || isLoadingVehicles}
                      aria-haspopup="listbox"
                      aria-expanded={isVehicleDropdownOpen}
                    >
                      {isLoadingVehicles ? (
                        <span className="etrm-vehicle-placeholder">
                          <Loader2 size={13} className="animate-spin" /> Loading vehicles&hellip;
                        </span>
                      ) : selectedVehicle ? (
                        <span className="etrm-vehicle-selected">
                          <Car size={13} className="text-indigo-500" />
                          <span>
                            {selectedVehicle.makeAndModel}
                            {selectedVehicle.registrationNumber && ` • ${selectedVehicle.registrationNumber}`}
                          </span>
                        </span>
                      ) : (
                        <span className="etrm-vehicle-placeholder">Select a vehicle from your fleet&hellip;</span>
                      )}
                      <ChevronDown size={14} className={`etrm-chevron${isVehicleDropdownOpen ? ' rotated' : ''}`} />
                    </button>

                    {isVehicleDropdownOpen && (
                      <>
                        <div className="etrm-vehicle-overlay" onClick={() => setIsVehicleDropdownOpen(false)} />
                        <ul className="etrm-vehicle-list" role="listbox">
                          {vehicles.length === 0 ? (
                            <li className="etrm-vehicle-empty">No fleet vehicles registered.</li>
                          ) : (
                            vehicles.map((v) => (
                              <li
                                key={v.id}
                                role="option"
                                aria-selected={v.id === form.vehicleId}
                                className={`etrm-vehicle-option${v.id === form.vehicleId ? ' selected' : ''}`}
                                onClick={() => {
                                  setField('vehicleId', v.id);
                                  setIsVehicleDropdownOpen(false);
                                }}
                              >
                                <div className="etrm-vehicle-option-info">
                                  <span className="etrm-vehicle-option-name">{v.makeAndModel}</span>
                                  {v.registrationNumber && (
                                    <span className="etrm-vehicle-option-plate">{v.registrationNumber}</span>
                                  )}
                                </div>
                                {v.id === form.vehicleId && <Check size={14} className="text-indigo-600" />}
                              </li>
                            ))
                          )}
                        </ul>
                      </>
                    )}
                  </div>
                  {errors.vehicleId && <span className="etrm-error-msg">{errors.vehicleId}</span>}
                </div>

                {/* Notes */}
                <div className="etrm-field">
                  <label htmlFor="etrm-note" className="etrm-label">
                    <FileText size={13} className="text-slate-400" />
                    Special Notes
                    <span className="etrm-optional">(optional)</span>
                  </label>
                  <textarea
                    id="etrm-note"
                    value={form.note}
                    onChange={(e) => setField('note', e.target.value)}
                    placeholder="Add any special instructions for this trip&hellip;"
                    rows={3}
                    className={`etrm-textarea${errors.note ? ' etrm-input-error' : ''}`}
                    disabled={isSubmitting}
                    maxLength={500}
                  />
                  <div className="etrm-note-footer">
                    {errors.note ? <span className="etrm-error-msg">{errors.note}</span> : <span />}
                    <span className="etrm-char-count">{form.note.length}/500</span>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {!isFetchingRequest && !fetchError && !isSuccess && rawRequest && (
          <div className="etrm-footer">
            <button type="button" className="etrm-btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" form="etrm-form" className="etrm-btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <><Loader2 size={14} className="animate-spin" /> Saving Changes&hellip;</>
              ) : (
                <><CheckCircle2 size={14} /> Save Changes</>
              )}
            </button>
          </div>
        )}
      </div>
    </>
  );
};

export default EditTripRequestModal;
