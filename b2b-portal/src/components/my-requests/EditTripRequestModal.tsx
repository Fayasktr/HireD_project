import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Calendar,
  Clock,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { TripRequestData } from '../../services/tripRequestService';
import {
  updateTripRequestApi,
  TripRequestApiError,
} from '../../services/tripRequestService';
import { useCompanyVehicles } from '../../hooks/useVehicles';
import {
  useTripRequestDetails,
  updateTripRequestInCache,
} from '../../hooks/useTripRequests';
import { toast } from '../../store/useToastStore';
import {
  sanitizeChecklistItems,
  serializeTripCategoryNote,
} from '@/constants/tripCategories';
import { LocationPickerModal } from '../booking/LocationPickerModal';
import { LocationField } from './LocationField';
import { DateTimeField } from './DateTimeField';
import { VehicleSelectField } from './VehicleSelectField';
import {
  useEditTripRequestForm,
  getTodayLocalDateStr,
} from './useEditTripRequestForm';
import type { TransportationRequestItem } from './myRequestsTypes';
import './editTripRequestModal.css';

export interface EditTripRequestModalProps {
  isOpen: boolean;
  request: TransportationRequestItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * EditTripRequestModal
 * Follows SOLID Principles:
 * - Single Responsibility Principle (SRP): Modal coordinates dialog lifecycle and server sync;
 *   field rendering is delegated to LocationField, DateTimeField, and VehicleSelectField;
 *   form validation and state are delegated to useEditTripRequestForm.
 * - Open/Closed Principle (OCP): Fields can be extended via props (themes, icons, constraints) without editing code.
 * - Liskov Substitution Principle (LSP): Modular field components conform to standard accessible HTML/React contracts.
 * - Interface Segregation Principle (ISP): Each field receives only the props it needs.
 * - Dependency Inversion Principle (DIP): Components depend on callback abstractions rather than hardcoded DOM/API logic.
 */
export const EditTripRequestModal: React.FC<EditTripRequestModalProps> = ({
  isOpen,
  request,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { data: vehicles = [], isLoading: isLoadingVehicles } = useCompanyVehicles();

  // Share authoritative single trip detail cache with RequestDetailsDrawer
  const {
    data: detailsResponse,
    isLoading: isFetchingRequest,
    isError,
    error: detailsError,
  } = useTripRequestDetails(request?.id, isOpen);

  const rawRequest = detailsResponse?.data?.tripRequest || null;
  const fetchError = isError
    ? (detailsError as Error)?.message || 'Failed to fetch request details.'
    : null;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [activePicker, setActivePicker] = useState<'pickup' | 'drop' | null>(null);

  const {
    form,
    errors,
    setField,
    setPickupLocation,
    setDropLocation,
    resetForm,
    validate,
  } = useEditTripRequestForm();

  const selectedVehicle = vehicles.find((v) => v.id === form.vehicleId) || null;

  const handleModalClose = useCallback(() => {
    setIsSuccess(false);
    setActivePicker(null);
    setIsSubmitting(false);
    onClose();
  }, [onClose]);

  // Initialize or reset form based on cached/fetched trip details
  useEffect(() => {
    if (isOpen && rawRequest) {
      resetForm(rawRequest);
    } else if (!isOpen) {
      resetForm(null);
    }
  }, [isOpen, rawRequest, resetForm]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activePicker === null) handleModalClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activePicker, handleModalClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawRequest?.id) return;

    if (!validate()) {
      toast.error('Please fix the highlighted fields before saving.', 'Validation Error');
      return;
    }

    setIsSubmitting(true);
    try {
      const cat = form.categoryConfig;
      const customChecklistConfig = cat ? sanitizeChecklistItems(cat.customChecklistItems) : undefined;
      const encodedNotes = cat
        ? serializeTripCategoryNote(cat, form.note.trim())
        : form.note.trim() || undefined;

      const response = await updateTripRequestApi(rawRequest.id, {
        tripType: 'POINT_TO_POINT',
        ...(cat
          ? {
              category: cat.category,
              secondaryVehicleId: cat.secondaryVehicleId || undefined,
              secondaryVehicleLabel: cat.secondaryVehicleLabel,
              workType: cat.workType || undefined,
              otpRequired: cat.otpRequired,
              yardRuleRequired: cat.yardRuleRequired,
              customChecklistConfig,
            }
          : {}),
        pickupAddress: form.pickupAddress.trim(),
        pickupLatitude: form.pickupLatitude,
        pickupLongitude: form.pickupLongitude,
        dropAddress: form.dropAddress.trim(),
        dropLatitude: form.dropLatitude,
        dropLongitude: form.dropLongitude,
        date: form.date,
        time: form.time,
        vehicleId: form.vehicleId,
        ...(form.note.trim() ? { notes: form.note.trim() } : {}),
      });

      // Update in-memory TanStack Query cache directly with zero network GET refetches
      const updatedTripFromApi = response?.data?.tripRequest;
      const scheduledAtIso =
        form.date && form.time
          ? `${form.date}T${form.time}:00`
          : rawRequest.scheduledAt;

      const mergedTrip: TripRequestData = {
        ...rawRequest,
        ...(updatedTripFromApi || {}),
        pickupAddress: form.pickupAddress.trim(),
        pickupLatitude: form.pickupLatitude,
        pickupLongitude: form.pickupLongitude,
        dropAddress: form.dropAddress.trim(),
        dropLatitude: form.dropLatitude,
        dropLongitude: form.dropLongitude,
        scheduledAt: scheduledAtIso,
        notes: encodedNotes,
        ...(selectedVehicle
          ? {
              vehicleId: selectedVehicle.id,
              vehicleType: selectedVehicle.vehicleType || rawRequest.vehicleType,
              vehicleMakeAndModel: selectedVehicle.makeAndModel || rawRequest.vehicleMakeAndModel,
              vehicleNumber: selectedVehicle.registrationNumber || rawRequest.vehicleNumber,
              transmission: selectedVehicle.transmission || rawRequest.transmission,
              fuelType: selectedVehicle.fuelType || rawRequest.fuelType,
            }
          : {}),
      };

      updateTripRequestInCache(queryClient, mergedTrip);

      setIsSuccess(true);
      toast.success(`Request ${rawRequest.code} updated successfully!`, 'Request Updated');
      onSuccess();
      setTimeout(() => handleModalClose(), 1200);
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
      <div className="etrm-backdrop" onClick={handleModalClose} aria-hidden="true" />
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
          <button type="button" className="etrm-close-btn" onClick={handleModalClose} aria-label="Close modal">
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
              <button type="button" className="etrm-btn-secondary" onClick={handleModalClose}>Close</button>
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
                {/* Pickup Address Field: Click field to open map (No "Select on Map" button) */}
                <LocationField
                  id="etrm-pickup"
                  label="Pickup Address"
                  value={form.pickupAddress}
                  placeholder="Click to select pickup location on map..."
                  error={errors.pickupAddress}
                  disabled={isSubmitting}
                  themeColor="indigo"
                  onOpenMap={() => setActivePicker('pickup')}
                />

                {/* Drop Address Field: Click field to open map (No "Select on Map" button) */}
                <LocationField
                  id="etrm-drop"
                  label="Drop Address"
                  value={form.dropAddress}
                  placeholder="Click to select destination on map..."
                  error={errors.dropAddress}
                  disabled={isSubmitting}
                  themeColor="emerald"
                  onOpenMap={() => setActivePicker('drop')}
                />

                {/* Reporting Date & Reporting Time (Clicking field or button opens selector) */}
                <div className="etrm-row-2col">
                  <DateTimeField
                    id="etrm-date"
                    type="date"
                    label="Reporting Date"
                    value={form.date}
                    min={today}
                    onChange={(val) => setField('date', val)}
                    error={errors.date}
                    disabled={isSubmitting}
                    icon={<Calendar size={13} className="text-[#6F2794]" />}
                  />

                  <DateTimeField
                    id="etrm-time"
                    type="time"
                    label="Reporting Time"
                    value={form.time}
                    onChange={(val) => setField('time', val)}
                    error={errors.time}
                    disabled={isSubmitting}
                    icon={<Clock size={13} className="text-[#6F2794]" />}
                  />
                </div>

                {/* Fleet Vehicle Dropdown Field */}
                <VehicleSelectField
                  value={form.vehicleId}
                  vehicles={vehicles}
                  isLoading={isLoadingVehicles}
                  error={errors.vehicleId}
                  disabled={isSubmitting}
                  onChange={(vId) => setField('vehicleId', vId)}
                />

                {/* Notes */}
                <div className="etrm-field">
                  <label htmlFor="etrm-note" className="etrm-label">
                    <FileText size={13} className="text-slate-400" />
                    <span>Special Notes</span>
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
            <button type="button" className="etrm-btn-secondary" onClick={handleModalClose} disabled={isSubmitting}>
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

      {/* Interactive Map Location Picker (Leaflet & Google Maps) */}
      <LocationPickerModal
        isOpen={activePicker !== null}
        onClose={() => setActivePicker(null)}
        title={activePicker === 'pickup' ? 'Select Pickup Location' : 'Select Drop Location'}
        pointType={activePicker === 'pickup' ? 'pickup' : 'destination'}
        currentAddress={activePicker === 'pickup' ? form.pickupAddress : form.dropAddress}
        initialCoords={{
          lat: activePicker === 'pickup' ? form.pickupLatitude : form.dropLatitude,
          lng: activePicker === 'pickup' ? form.pickupLongitude : form.dropLongitude,
        }}
        onConfirm={(loc) => {
          if (activePicker === 'pickup') {
            setPickupLocation(loc);
          } else if (activePicker === 'drop') {
            setDropLocation(loc);
          }
          setActivePicker(null);
        }}
      />
    </>
  );
};

export default EditTripRequestModal;
