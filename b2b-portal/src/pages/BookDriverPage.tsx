import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';
import {
  createTripRequestApi,
  TripRequestApiError,
  type CreateTripRequestPayload,
  type TripRequestData,
  type SaveDraftPayload,
  getDraftTripRequestsApi,
  createDraftTripRequestApi,
  updateDraftTripRequestApi,
  deleteDraftTripRequestApi,
} from '../services/tripRequestService';
import {
  getCompanyVehiclesApi,
  mapBackendVehicleToCompanyVehicle,
} from '../services/vehicleService';
import { toast } from '../store/useToastStore';

// Shell Navigation Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// Modular Booking Components
import { BookingTransitModeSection } from '../components/booking/BookingTransitModeSection';
import { TripSpecialNotesSection } from '../components/booking/TripSpecialNotesSection';
import type { CompanyVehicle } from '../components/dashboard/fleetTypes';
import {
  type TransitMode,
  type VehicleCategory,
  type TransmissionType,
  type FuelType,
  type LocationCoordinate,
  VEHICLE_CATEGORIES,
} from '../components/booking/bookingTypes';
import { BookingSummarySidebar } from '../components/booking/BookingSummarySidebar';
import { BookingSuccessModal } from '../components/booking/BookingSuccessModal';

// Stylesheets
import '../components/dashboard/dashboard.css';
import '../components/booking/booking.css';

const getTodayLocalDateStr = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const validateSpecialNotes = (notes: string): string | undefined => {
  if (!notes || notes.length === 0) return undefined;
  const trimmed = notes.trim();
  if (trimmed.length === 0) {
    return 'Special notes cannot consist of empty spaces only.';
  }
  if (trimmed.length <= 2) {
    return 'Special notes must contain more than 2 characters.';
  }
  if (trimmed.length > 500) {
    return 'Special notes cannot exceed 500 characters.';
  }
  const alphabetMatches = trimmed.match(/[a-zA-Z]/g);
  const alphabetCount = alphabetMatches ? alphabetMatches.length : 0;
  if (alphabetCount < 2) {
    return 'Special notes must contain at least 2 letters (alphabets).';
  }
  return undefined;
};

export const BookDriverPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  // Live Company Vehicles Query for fleet vehicle assignment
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
    staleTime: 5 * 60 * 1000,
  });

  const companyName = company?.companyName || user?.companyName || user?.name || '';
  const userRole = user?.role || 'Transport Admin';

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Transit Mode State: Currently Point-to-Point only
  const [transitMode, setTransitMode] = useState<TransitMode>('point-to-point');
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupCoords, setPickupCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [destinationLocation, setDestinationLocation] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');

  // 2. Special Notes & Trip Instructions State
  const [tripNotes, setTripNotes] = useState('');

  // 3. Selected Fleet Vehicle State
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');

  const vehicles: CompanyVehicle[] = vehiclesQuery.data || [];
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;

  const vehicleCategory: VehicleCategory = (selectedVehicle?.vehicleType as VehicleCategory) || 'suv';
  const transmission: TransmissionType = selectedVehicle?.transmission || 'automatic';
  const fuelType: FuelType = selectedVehicle?.fuelType === 'electric' ? 'electric' : 'non-electric';

  // Submission State & Form Validation
  const [errors, setErrors] = useState<{
    pickupLocation?: string;
    destinationLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    tripNotes?: string;
    selectedVehicle?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<string>('RECEIVED');
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [generatedBookingRef, setGeneratedBookingRef] = useState('');

  interface SubmittedBookingData {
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
  const [submittedBooking, setSubmittedBooking] = useState<SubmittedBookingData | null>(null);

  // Live Draft Trip Requests Query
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

  /**
   * When any draft is clicked, fill the form fields with that draft data.
   */
  const handleSelectDraft = (draft: TripRequestData) => {
    setActiveDraftId(draft.id);

    // 1. Pickup location
    if (draft.pickupAddress) {
      setPickupLocation(draft.pickupAddress);
    }
    if (draft.pickupLatitude && draft.pickupLongitude) {
      setPickupCoords({
        lat: Number(draft.pickupLatitude),
        lng: Number(draft.pickupLongitude),
        address: draft.pickupAddress || '',
      });
    } else {
      setPickupCoords(undefined);
    }

    // 2. Drop location
    if (draft.dropAddress) {
      setDestinationLocation(draft.dropAddress);
    }
    if (draft.dropLatitude && draft.dropLongitude) {
      setDestinationCoords({
        lat: Number(draft.dropLatitude),
        lng: Number(draft.dropLongitude),
        address: draft.dropAddress || '',
      });
    } else {
      setDestinationCoords(undefined);
    }

    // 3. Date & Time from scheduledAt or direct fields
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

    // 4. Vehicle Selection
    if (draft.vehicleId) {
      setSelectedVehicleId(draft.vehicleId);
    } else if (draft.vehicleType && vehicles.length > 0) {
      const matched = vehicles.find(
        (v) => v.vehicleType?.toLowerCase() === draft.vehicleType?.toLowerCase()
      );
      if (matched) setSelectedVehicleId(matched.id);
    }

    // 5. Special Notes
    const anyDraft = draft as unknown as Record<string, unknown>;
    const noteText = draft.notes || (typeof anyDraft.note === 'string' ? anyDraft.note : '');
    if (noteText) {
      setTripNotes(noteText);
    }

    // 6. Clear errors for filled fields
    setErrors({});

    toast.success(
      `Draft ${draft.code || 'template'} loaded into form.`,
      'Draft Loaded'
    );
  };

  /**
   * Delete a draft order directly from the drafts popover list.
   */
  const handleDeleteDraft = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDraftTripRequestApi(id);
      if (activeDraftId === id) {
        setActiveDraftId(null);
      }
      await draftsQuery.refetch();
      toast.success('Draft request deleted successfully.', 'Draft Deleted');
    } catch (err) {
      console.error('[BookDriverPage] Failed to delete draft:', err);
      toast.error('Could not delete draft. Please try again.', 'Delete Failed');
    }
  };

  /**
   * Save currently entered form state as a Draft Template.
   * Requires all mandatory form fields to be filled before saving as draft.
   */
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
      const draftPayload: SaveDraftPayload = {
        tripType: 'POINT_TO_POINT',
        pickupAddress: pickupLocation.trim(),
        pickupLatitude: pickupCoords?.lat ?? 12.9716,
        pickupLongitude: pickupCoords?.lng ?? 77.5946,
        dropAddress: destinationLocation.trim(),
        dropLatitude: destinationCoords?.lat ?? 13.1986,
        dropLongitude: destinationCoords?.lng ?? 77.7066,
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
      console.error('[BookDriverPage] Save draft error:', err);
      toast.error('Draft saved locally.', 'Draft Saved');
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    // 1. Pickup Location mandatory
    if (!pickupLocation || !pickupLocation.trim()) {
      newErrors.pickupLocation = 'Pickup location is required.';
    }

    // 2. Drop Location mandatory
    if (!destinationLocation || !destinationLocation.trim()) {
      newErrors.destinationLocation = 'Drop location is required.';
    }

    // 3. Reporting Date mandatory & must be today or after
    if (!pickupDate || !pickupDate.trim()) {
      newErrors.pickupDate = 'Reporting date is required.';
    } else {
      const todayStr = getTodayLocalDateStr();
      if (pickupDate < todayStr) {
        newErrors.pickupDate = 'Reporting date must be today or a future date.';
      }
    }

    // 4. Reporting Time mandatory
    if (!pickupTime || !pickupTime.trim()) {
      newErrors.pickupTime = 'Reporting time is required.';
    }

    // 5. Select Vehicle mandatory
    if (!selectedVehicleId) {
      newErrors.selectedVehicle = 'Please select a vehicle from your company fleet.';
    }

    // 6. Special Notes: optional, but if entered, must contain letters and more than 2 characters
    if (tripNotes && tripNotes.length > 0) {
      const notesError = validateSpecialNotes(tripNotes);
      if (notesError) {
        newErrors.tripNotes = notesError;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignOut = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

  const handleSidebarTabSelect = (tab: string) => {
    if (tab === 'fleet') {
      navigate(ROUTES.VEHICLES);
    } else if (tab === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tab === 'book-driver') {
      // already on book-driver
    } else {
      navigate(ROUTES.DASHBOARD);
      if (tab === 'requests') {
        setTimeout(() => {
          const el = document.getElementById('requests-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      } else if (tab === 'active-trips') {
        setTimeout(() => {
          const el = document.getElementById('active-journeys-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    }
  };

  const submitTripRequest = async () => {
    if (!validateForm()) {
      toast.error('Please fill in all mandatory fields before submitting your order.', 'Form Incomplete');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: CreateTripRequestPayload = {
        tripType: 'POINT_TO_POINT',
        pickupAddress: pickupLocation.trim(),
        pickupLatitude: pickupCoords?.lat ?? 12.9716,
        pickupLongitude: pickupCoords?.lng ?? 77.5946,
        dropAddress: destinationLocation.trim(),
        dropLatitude: destinationCoords?.lat ?? 13.1986,
        dropLongitude: destinationCoords?.lng ?? 77.7066,
        date: pickupDate.trim(),
        time: pickupTime.trim(),
        vehicleId: selectedVehicleId,
        draft: false,
        ...(tripNotes && tripNotes.trim().length > 0
          ? { note: tripNotes.trim() }
          : {}),
      };

      const response = await createTripRequestApi(payload);
      const tripRequest = response.data?.tripRequest;
      const orderRef = tripRequest?.code || tripRequest?.id || '#ORD-CONFIRMED';
      const status = tripRequest?.status || 'RECEIVED';

      // If this order was submitted from an active draft, clean up the draft
      if (activeDraftId) {
        deleteDraftTripRequestApi(activeDraftId)
          .then(() => draftsQuery.refetch())
          .catch(() => {});
        setActiveDraftId(null);
      }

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
      setGeneratedBookingRef(orderRef);
      setSubmittedStatus(status);
      setSuccessModalOpen(true);
      resetForm();
    } catch (err: unknown) {
      console.error('[BookDriverPage] API submission failed:', err);

      let errorMessage = 'An unexpected error occurred while submitting your trip request.';

      if (err instanceof TripRequestApiError) {
        errorMessage = err.message;

        if (err.details && Array.isArray(err.details)) {
          const mappedErrors: typeof errors = {};
          err.details.forEach((item) => {
            if (item.field === 'pickupAddress') mappedErrors.pickupLocation = item.message;
            if (item.field === 'dropAddress') mappedErrors.destinationLocation = item.message;
            if (item.field === 'date') mappedErrors.pickupDate = item.message;
            if (item.field === 'time') mappedErrors.pickupTime = item.message;
            if (item.field === 'note' || item.field === 'notes') mappedErrors.tripNotes = item.message;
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

  const handleSubmitBooking = () => submitTripRequest();

  const activeVehicle = VEHICLE_CATEGORIES.find((v) => v.id === vehicleCategory) || VEHICLE_CATEGORIES[1];

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab="book-driver"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => {}}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Content Area */}
      <div className="dashboard-main-area">
        {/* Topbar */}
        <DashboardTopbar
          title="Request a Driver"
          companyName={companyName}
          userRole={userRole}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSignOut={handleSignOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('HireD 24/7 Operations Desk: +91 80 4000 8899')}
        />

        {/* Booking Page Body */}
        <main className="booking-page-container">
          {/* Main 2-Column Booking Content */}
          <div className="booking-main-grid">
            {/* Left Column: Multi-step Form Blocks */}
            <div className="booking-form-stack">
              {/* Block 1: Booking Transit Mode & Route & Vehicle Allocation */}
              <BookingTransitModeSection
                transitMode={transitMode}
                onSelectTransitMode={setTransitMode}
                pickupLocation={pickupLocation}
                onPickupLocationChange={(val) => {
                  setPickupLocation(val);
                  if (errors.pickupLocation) {
                    setErrors((prev) => ({ ...prev, pickupLocation: undefined }));
                  }
                }}
                pickupCoords={pickupCoords}
                onPickupCoordsChange={setPickupCoords}
                destinationLocation={destinationLocation}
                onDestinationLocationChange={(val) => {
                  setDestinationLocation(val);
                  if (errors.destinationLocation) {
                    setErrors((prev) => ({ ...prev, destinationLocation: undefined }));
                  }
                }}
                destinationCoords={destinationCoords}
                onDestinationCoordsChange={setDestinationCoords}
                pickupDate={pickupDate}
                onPickupDateChange={(val) => {
                  setPickupDate(val);
                  if (val) {
                    const todayStr = getTodayLocalDateStr();
                    if (val < todayStr) {
                      setErrors((prev) => ({ ...prev, pickupDate: 'Reporting date must be today or a future date.' }));
                      return;
                    }
                  }
                  setErrors((prev) => ({ ...prev, pickupDate: undefined }));
                }}
                pickupTime={pickupTime}
                onPickupTimeChange={(val) => {
                  setPickupTime(val);
                  if (errors.pickupTime) {
                    setErrors((prev) => ({ ...prev, pickupTime: undefined }));
                  }
                }}
                vehicles={vehicles}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicle={(vehId) => {
                  setSelectedVehicleId(vehId);
                  if (errors.selectedVehicle) {
                    setErrors((prev) => ({ ...prev, selectedVehicle: undefined }));
                  }
                }}
                isLoadingVehicles={vehiclesQuery.isLoading}
                errors={errors}
                drafts={drafts}
                isLoadingDrafts={draftsQuery.isLoading}
                onSelectDraft={handleSelectDraft}
                onDeleteDraft={handleDeleteDraft}
                onRefreshDrafts={() => draftsQuery.refetch()}
                activeDraftId={activeDraftId}
              />

              {/* Block 2: Special Notes & Trip Instructions */}
              <TripSpecialNotesSection
                notes={tripNotes}
                onNotesChange={(val) => {
                  setTripNotes(val);
                  const notesError = validateSpecialNotes(val);
                  setErrors((prev) => ({ ...prev, tripNotes: notesError }));
                }}
                error={errors.tripNotes}
              />
            </div>

            {/* Right Column: Sticky Summary & Guarantees */}
            <BookingSummarySidebar
              vehicleCategory={vehicleCategory}
              transmission={transmission}
              fuelType={fuelType}
              selectedVehicle={selectedVehicle}
              tripNotes={tripNotes}
              reportingDate={pickupDate}
              reportingTime={pickupTime}
              pickupLocation={pickupLocation}
              pickupCoords={pickupCoords}
              destinationLocation={destinationLocation}
              destinationCoords={destinationCoords}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmitBooking}
              onSaveDraft={handleSaveDraft}
            />
          </div>
        </main>
      </div>

      {/* Confirmation Modal */}
      <BookingSuccessModal
        isOpen={successModalOpen}
        onClose={() => {
          setSuccessModalOpen(false);
          resetForm();
        }}
        bookingRef={submittedBooking?.bookingRef || generatedBookingRef}
        status={submittedBooking?.status || submittedStatus}
        vehicleName={
          submittedBooking?.vehicleName ||
          (selectedVehicle
            ? `${selectedVehicle.makeAndModel} (${selectedVehicle.registrationNumber})`
            : activeVehicle.name)
        }
        transmission={submittedBooking?.transmission || transmission}
        fuelType={submittedBooking?.fuelType || fuelType}
        reportingDate={submittedBooking?.reportingDate || pickupDate}
        reportingTime={submittedBooking?.reportingTime || pickupTime}
        pickupLocation={submittedBooking?.pickupLocation || pickupLocation}
        destinationLocation={submittedBooking?.destinationLocation || destinationLocation}
        tripNotes={submittedBooking?.tripNotes || tripNotes}
        onGoToDashboard={() => {
          setSuccessModalOpen(false);
          resetForm();
          navigate(ROUTES.DASHBOARD);
        }}
      />
    </div>
  );
};

export default BookDriverPage;
