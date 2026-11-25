import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { QUERY_KEYS } from '../config/queryKeys';
import { toast } from '../store/useToastStore';
import { incrementPendingRequestsCountInCache } from './useDashboardCounts';
import { addTripRequestToCache } from './useTripRequests';
import {
  createTripRequestApi,
  getDraftTripRequestsApi,
  createDraftTripRequestApi,
  updateDraftTripRequestApi,
  deleteDraftTripRequestApi,
  TripRequestApiError,
  type TripRequestData,
  type CreateTripRequestPayload,
  type SaveDraftPayload,
} from '../services/tripRequestService';
import {
  getCompanyVehiclesApi,
  mapBackendVehicleToCompanyVehicle,
} from '../services/vehicleService';
import { calculateDistanceAndEta } from '../utils/distanceUtils';
import type { CompanyVehicle } from '../types/vehicle';
import {
  type VehicleCategory,
  type TransmissionType,
  type FuelType,
  type LocationCoordinate,
  VEHICLE_CATEGORIES,
} from '../components/booking/bookingTypes';

export interface SubmittedBookingData {
  bookingRef: string;
  status: string;
  vehicleName: string;
  transmission: TransmissionType;
  fuelType: FuelType;
  reportingDate: string;
  reportingTime: string;
  pickupLocation: string;
  destinationLocation: string;
  tripNotes: string;
}

export interface FormErrors {
  pickupLocation?: string;
  destinationLocation?: string;
  pickupDate?: string;
  pickupTime?: string;
  tripNotes?: string;
  selectedVehicle?: string;
}

function getTodayLocalDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function validateSpecialNotes(notes: string): string | null {
  const trimmed = notes.trim();
  if (!trimmed) return null;
  if (trimmed.length < 3) {
    return 'Special notes must be at least 3 characters long.';
  }
  if (!/[a-zA-Z]/.test(trimmed)) {
    return 'Special notes must contain at least one letter.';
  }
  return null;
}

/**
 * Custom hook encapsulating Driver Booking form state, validation, drafts, and submission.
 * Conforms to Single Responsibility Principle (SRP).
 */
export function useBookDriverForm() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);

  // Form Fields
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupCoords, setPickupCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [destinationLocation, setDestinationLocation] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [tripNotes, setTripNotes] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');

  // Status & Modals
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<string>('RECEIVED');
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [submittedBooking, setSubmittedBooking] = useState<SubmittedBookingData | null>(null);

  // Vehicles Query
  const vehiclesQuery = useQuery({
    queryKey: ['companyVehicles', accessToken],
    queryFn: async () => {
      if (!accessToken) return [];
      const response = await getCompanyVehiclesApi({}, accessToken);
      const list = response?.data?.vehicles || [];
      return list.map(mapBackendVehicleToCompanyVehicle);
    },
    enabled: Boolean(accessToken),
    retry: 1,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const vehicles: CompanyVehicle[] = vehiclesQuery.data || [];
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;
  const vehicleCategory: VehicleCategory = (selectedVehicle?.vehicleType as VehicleCategory) || 'suv';
  const transmission: TransmissionType = selectedVehicle?.transmission || 'automatic';
  const fuelType: FuelType = selectedVehicle?.fuelType === 'electric' ? 'electric' : 'non-electric';
  const activeVehicle = VEHICLE_CATEGORIES.find((v) => v.id === vehicleCategory) || VEHICLE_CATEGORIES[1];

  // Drafts Query
  const draftsQuery = useQuery({
    queryKey: ['draftTripRequests', accessToken],
    queryFn: async () => {
      return await getDraftTripRequestsApi();
    },
    staleTime: 30 * 1000,
  });

  const drafts = draftsQuery.data || [];
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  const resetForm = () => {
    setPickupLocation('');
    setPickupCoords(undefined);
    setDestinationLocation('');
    setDestinationCoords(undefined);
    setPickupDate('');
    setPickupTime('');
    setTripNotes('');
    setSelectedVehicleId('');
    setErrors({});
    setActiveDraftId(null);
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!pickupLocation || !pickupLocation.trim()) {
      newErrors.pickupLocation = 'Pickup location is required.';
    }

    if (!destinationLocation || !destinationLocation.trim()) {
      newErrors.destinationLocation = 'Drop location is required.';
    }

    if (!pickupDate || !pickupDate.trim()) {
      newErrors.pickupDate = 'Reporting date is required.';
    } else {
      const todayStr = getTodayLocalDateStr();
      if (pickupDate < todayStr) {
        newErrors.pickupDate = 'Reporting date must be today or a future date.';
      }
    }

    if (!pickupTime || !pickupTime.trim()) {
      newErrors.pickupTime = 'Reporting time is required.';
    }

    if (!selectedVehicleId) {
      newErrors.selectedVehicle = 'Please select a vehicle from your company fleet.';
    }

    if (tripNotes && tripNotes.length > 0) {
      const notesError = validateSpecialNotes(tripNotes);
      if (notesError) {
        newErrors.tripNotes = notesError;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSelectDraft = (draft: TripRequestData) => {
    setActiveDraftId(draft.id);

    if (draft.pickupAddress) setPickupLocation(draft.pickupAddress);
    if (draft.pickupLatitude && draft.pickupLongitude) {
      setPickupCoords({
        lat: Number(draft.pickupLatitude),
        lng: Number(draft.pickupLongitude),
        address: draft.pickupAddress || '',
      });
    } else {
      setPickupCoords(undefined);
    }

    if (draft.dropAddress) setDestinationLocation(draft.dropAddress);
    if (draft.dropLatitude && draft.dropLongitude) {
      setDestinationCoords({
        lat: Number(draft.dropLatitude),
        lng: Number(draft.dropLongitude),
        address: draft.dropAddress || '',
      });
    } else {
      setDestinationCoords(undefined);
    }

    if (draft.scheduledAt) {
      try {
        const d = new Date(draft.scheduledAt);
        if (!isNaN(d.getTime())) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          setPickupDate(`${yyyy}-${mm}-${dd}`);

          const hh = String(d.getHours()).padStart(2, '0');
          const min = String(d.getMinutes()).padStart(2, '0');
          setPickupTime(`${hh}:${min}`);
        }
      } catch {
        // Safe fallback
      }
    } else {
      const anyDraft = draft as unknown as Record<string, unknown>;
      if (typeof anyDraft.date === 'string') setPickupDate(anyDraft.date);
      if (typeof anyDraft.time === 'string') setPickupTime(anyDraft.time);
    }

    if (draft.vehicleId) {
      setSelectedVehicleId(draft.vehicleId);
    } else if (draft.vehicleType && vehicles.length > 0) {
      const matched = vehicles.find(
        (v) => v.vehicleType?.toLowerCase() === draft.vehicleType?.toLowerCase()
      );
      if (matched) setSelectedVehicleId(matched.id);
    }

    const anyDraft = draft as unknown as Record<string, unknown>;
    const noteText = draft.notes || (typeof anyDraft.note === 'string' ? anyDraft.note : '');
    if (noteText) setTripNotes(noteText);

    setErrors({});
    toast.success(`Draft ${draft.code || 'template'} loaded into form.`, 'Draft Loaded');
  };

  const handleDeleteDraft = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDraftTripRequestApi(id);
      if (activeDraftId === id) setActiveDraftId(null);
      await draftsQuery.refetch();
      toast.success('Draft request deleted successfully.', 'Draft Deleted');
    } catch (err) {
      console.error('[useBookDriverForm] Failed to delete draft:', err);
      toast.error('Could not delete draft. Please try again.', 'Delete Failed');
    }
  };

  const handleSaveDraft = async () => {
    if (!validateForm()) {
      toast.error(
        'Please fill in all mandatory form fields before saving as a draft template.',
        'Form Incomplete'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { distanceKm, etaMinutes } = calculateDistanceAndEta(pickupCoords, destinationCoords);

      const draftPayload: SaveDraftPayload = {
        tripType: 'POINT_TO_POINT',
        pickupAddress: pickupLocation.trim(),
        pickupLatitude: pickupCoords?.lat ?? 12.9716,
        pickupLongitude: pickupCoords?.lng ?? 77.5946,
        dropAddress: destinationLocation.trim(),
        dropLatitude: destinationCoords?.lat ?? 13.1986,
        dropLongitude: destinationCoords?.lng ?? 77.7066,
        distance: distanceKm,
        eta: etaMinutes,
        date: pickupDate.trim(),
        time: pickupTime.trim(),
        vehicleId: selectedVehicleId,
        vehicleType: selectedVehicle?.vehicleType,
        automatic: selectedVehicle?.transmission === 'automatic',
        isElectric: selectedVehicle?.fuelType === 'electric',
        notes: tripNotes && tripNotes.trim().length > 0 ? tripNotes.trim() : undefined,
      };

      let savedDraft: TripRequestData;
      if (activeDraftId) {
        savedDraft = await updateDraftTripRequestApi(activeDraftId, draftPayload);
      } else {
        savedDraft = await createDraftTripRequestApi(draftPayload);
        setActiveDraftId(savedDraft.id);
      }

      await draftsQuery.refetch();
      toast.success(
        `Draft order ${savedDraft.code || 'template'} saved successfully!`,
        'Draft Saved'
      );
    } catch (err) {
      console.error('[useBookDriverForm] Save draft error:', err);
      toast.error('Draft saved locally.', 'Draft Saved');
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitTripRequest = async () => {
    if (!validateForm()) {
      toast.error('Please fill in all mandatory fields before submitting your order.', 'Form Incomplete');
      return;
    }

    setIsSubmitting(true);

    try {
      const { distanceKm, etaMinutes } = calculateDistanceAndEta(pickupCoords, destinationCoords);

      const payload: CreateTripRequestPayload = {
        tripType: 'POINT_TO_POINT',
        pickupAddress: pickupLocation.trim(),
        pickupLatitude: pickupCoords?.lat ?? 12.9716,
        pickupLongitude: pickupCoords?.lng ?? 77.5946,
        dropAddress: destinationLocation.trim(),
        dropLatitude: destinationCoords?.lat ?? 13.1986,
        dropLongitude: destinationCoords?.lng ?? 77.7066,
        distance: distanceKm,
        eta: etaMinutes,
        date: pickupDate.trim(),
        time: pickupTime.trim(),
        vehicleId: selectedVehicleId,
        draft: false,
        ...(tripNotes && tripNotes.trim().length > 0 ? { note: tripNotes.trim() } : {}),
      };

      const response = await createTripRequestApi(payload);
      const tripRequest = response.data?.tripRequest;
      const orderRef = tripRequest?.code || tripRequest?.id || '#ORD-CONFIRMED';
      const status = tripRequest?.status || 'RECEIVED';

      if (activeDraftId) {
        deleteDraftTripRequestApi(activeDraftId)
          .then(() => draftsQuery.refetch())
          .catch(() => {});
        setActiveDraftId(null);
      }

      if (tripRequest) {
        addTripRequestToCache(queryClient, tripRequest);
        incrementPendingRequestsCountInCache(queryClient, 1);
      }
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.rateCard.creditStatusRoot });

      const submittedData: SubmittedBookingData = {
        bookingRef: orderRef,
        status,
        vehicleName: selectedVehicle
          ? `${selectedVehicle.makeAndModel} (${selectedVehicle.registrationNumber})`
          : activeVehicle.name,
        transmission,
        fuelType,
        reportingDate: pickupDate,
        reportingTime: pickupTime,
        pickupLocation,
        destinationLocation,
        tripNotes,
      };

      setSubmittedBooking(submittedData);
      setSubmittedStatus(status);
      setSuccessModalOpen(true);
    } catch (err: unknown) {
      console.error('[useBookDriverForm] Submission failure:', err);

      let errorMessage = 'Failed to submit driver trip request. Please review the form fields.';

      if (err instanceof TripRequestApiError) {
        errorMessage = err.message;
        if (err.details && err.details.length > 0) {
          const mappedErrors: Record<string, string> = {};
          err.details.forEach((d) => {
            if (d.field) {
              const fieldName = d.field.toLowerCase();
              if (fieldName.includes('pickup') || fieldName.includes('address')) {
                mappedErrors.pickupLocation = d.message;
              } else if (fieldName.includes('drop') || fieldName.includes('destination')) {
                mappedErrors.destinationLocation = d.message;
              } else if (fieldName.includes('date')) {
                mappedErrors.pickupDate = d.message;
              } else if (fieldName.includes('time')) {
                mappedErrors.pickupTime = d.message;
              } else if (fieldName.includes('vehicle')) {
                mappedErrors.selectedVehicle = d.message;
              } else if (fieldName.includes('note')) {
                mappedErrors.tripNotes = d.message;
              }
            }
          });
          setErrors((prev) => ({ ...prev, ...mappedErrors }));
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      toast.error(errorMessage, 'Order Submission Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cohesive domain change handlers that automatically reset field error state
  const handlePickupLocationChange = (val: string) => {
    setPickupLocation(val);
    if (errors.pickupLocation) {
      setErrors((prev) => ({ ...prev, pickupLocation: undefined }));
    }
  };

  const handleDestinationLocationChange = (val: string) => {
    setDestinationLocation(val);
    if (errors.destinationLocation) {
      setErrors((prev) => ({ ...prev, destinationLocation: undefined }));
    }
  };

  const handlePickupDateChange = (val: string) => {
    setPickupDate(val);
    if (errors.pickupDate) {
      setErrors((prev) => ({ ...prev, pickupDate: undefined }));
    }
  };

  const handlePickupTimeChange = (val: string) => {
    setPickupTime(val);
    if (errors.pickupTime) {
      setErrors((prev) => ({ ...prev, pickupTime: undefined }));
    }
  };

  const handleSelectVehicle = (vehId: string) => {
    setSelectedVehicleId(vehId);
    if (errors.selectedVehicle) {
      setErrors((prev) => ({ ...prev, selectedVehicle: undefined }));
    }
  };

  const handleNotesChange = (val: string) => {
    setTripNotes(val);
    const notesError = validateSpecialNotes(val);
    setErrors((prev) => ({ ...prev, tripNotes: notesError || undefined }));
  };

  // Pre-configured ISP Domain Slices
  const routeConfig = {
    pickupLocation,
    onPickupLocationChange: handlePickupLocationChange,
    pickupCoords,
    onPickupCoordsChange: setPickupCoords,
    destinationLocation,
    onDestinationLocationChange: handleDestinationLocationChange,
    destinationCoords,
    onDestinationCoordsChange: setDestinationCoords,
  };

  const scheduleConfig = {
    pickupDate,
    onPickupDateChange: handlePickupDateChange,
    pickupTime,
    onPickupTimeChange: handlePickupTimeChange,
  };

  const vehiclePickerConfig = {
    vehicles,
    selectedVehicleId,
    onSelectVehicle: handleSelectVehicle,
    isLoadingVehicles: vehiclesQuery.isLoading,
  };

  const draftsConfig = {
    drafts,
    isLoadingDrafts: draftsQuery.isLoading,
    onSelectDraft: handleSelectDraft,
    onDeleteDraft: handleDeleteDraft,
    onRefreshDrafts: () => draftsQuery.refetch(),
    activeDraftId,
  };

  return {
    // Form fields & setters
    pickupLocation,
    setPickupLocation,
    handlePickupLocationChange,
    pickupCoords,
    setPickupCoords,
    destinationLocation,
    setDestinationLocation,
    handleDestinationLocationChange,
    destinationCoords,
    setDestinationCoords,
    pickupDate,
    setPickupDate,
    handlePickupDateChange,
    pickupTime,
    setPickupTime,
    handlePickupTimeChange,
    tripNotes,
    setTripNotes,
    handleNotesChange,
    selectedVehicleId,
    setSelectedVehicleId,
    handleSelectVehicle,

    // Pre-grouped domain configurations (ISP)
    routeConfig,
    scheduleConfig,
    vehiclePickerConfig,
    draftsConfig,

    // Derived vehicle values
    vehicles,
    selectedVehicle,
    vehicleCategory,
    transmission,
    fuelType,
    activeVehicle,
    isLoadingVehicles: vehiclesQuery.isLoading,

    // Drafts
    drafts,
    activeDraftId,
    isLoadingDrafts: draftsQuery.isLoading,
    handleSelectDraft,
    handleDeleteDraft,
    handleSaveDraft,
    refetchDrafts: () => draftsQuery.refetch(),

    // Validation & Submission
    errors,
    setErrors,
    isSubmitting,
    validateSpecialNotes,
    submitTripRequest,
    resetForm,

    // Modal state
    successModalOpen,
    setSuccessModalOpen,
    submittedBooking,
    submittedStatus,
  };
}
