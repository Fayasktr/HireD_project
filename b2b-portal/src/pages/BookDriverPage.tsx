import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';
import {
  createTripRequestApi,
  TripRequestApiError,
  type CreateTripRequestPayload,
} from '../services/tripRequestService';
import { toast } from '../store/useToastStore';

// Shell Navigation Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// Modular Booking Components
import { BookingTransitModeSection } from '../components/booking/BookingTransitModeSection';
import { TripSpecialNotesSection } from '../components/booking/TripSpecialNotesSection';
import { VehicleTierSelectionSection } from '../components/booking/VehicleTierSelectionSection';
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
  const logout = useAuthStore((state) => state.logout);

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

  // 3. Company Vehicle Details State for Driver Allocation
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('suv');
  const [transmission, setTransmission] = useState<TransmissionType>('automatic');
  const [fuelType, setFuelType] = useState<FuelType>('non-electric');

  // Submission State & Form Validation
  const [errors, setErrors] = useState<{
    pickupLocation?: string;
    destinationLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    tripNotes?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedStatus, setSubmittedStatus] = useState<string>('RECEIVED');
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [generatedBookingRef, setGeneratedBookingRef] = useState('');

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

    // 5. Special Notes: optional, but if entered, must contain letters and more than 2 characters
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
    if (tab === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tab === 'book-driver') {
      // already on book-driver
    } else {
      navigate(ROUTES.DASHBOARD);
    }
  };

  const submitTripRequest = async (isDraft: boolean) => {
    setServerError(null);

    if (!validateForm()) {
      toast.error(
        isDraft
          ? 'Please fill in required fields before saving as draft template.'
          : 'Please fill in all mandatory fields before submitting your order.',
        'Form Incomplete'
      );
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
        vehicleType: vehicleCategory,
        automatic: transmission === 'automatic',
        isElectric: fuelType === 'electric',
        draft: isDraft,
        ...(tripNotes && tripNotes.trim().length > 0
          ? { note: tripNotes.trim() }
          : {}),
      };

      const response = await createTripRequestApi(payload);
      const tripRequest = response.data?.tripRequest;
      const orderRef = tripRequest?.code || tripRequest?.id || `#ORD-${Math.floor(8000 + Math.random() * 1000)}`;
      const status = tripRequest?.status || (isDraft ? 'DRAFT' : 'RECEIVED');

      if (isDraft) {
        toast.success(
          `Draft template ${orderRef} saved successfully to your corporate catalog!`,
          'Draft Template Saved'
        );
      } else {
        setGeneratedBookingRef(orderRef);
        setSubmittedStatus(status);
        setSuccessModalOpen(true);

        toast.success(
          `Driver order ${orderRef} submitted successfully! Central operations has received your request.`,
          'Order Received'
        );
      }
    } catch (err: unknown) {
      console.error(`[BookDriverPage] ${isDraft ? 'Save draft' : 'API submission'} failed:`, err);

      let errorMessage = `An unexpected error occurred while ${
        isDraft ? 'saving your draft template' : 'submitting your trip request'
      }.`;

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

      setServerError(errorMessage);
      toast.error(errorMessage, isDraft ? 'Draft Save Failed' : 'Order Submission Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitBooking = () => submitTripRequest(false);
  const handleSaveDraft = () => submitTripRequest(true);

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
          {/* Page Header Row */}
          <div className="booking-header-row">
            <div className="booking-header-left">
              <h1 className="booking-title">Create Driver Order</h1>
              <p className="booking-subtitle">
                Request a verified professional driver for company transit, vehicle relocation, staff commute, or executive duties.
              </p>
            </div>
          </div>

          {/* Main 2-Column Booking Content */}
          <div className="booking-main-grid">
            {/* Left Column: Multi-step Form Blocks */}
            <div className="booking-form-stack">
              {/* Server Error Alert Banner */}
              {serverError && (
                <div
                  role="alert"
                  className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-rose-800 text-xs sm:text-sm animate-in fade-in"
                >
                  <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={18} />
                  <div className="flex-1">
                    <strong className="font-bold">Failed to submit driver order request:</strong>
                    <p className="mt-0.5 text-rose-700 font-medium">{serverError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setServerError(null)}
                    className="text-rose-400 hover:text-rose-600 font-bold p-1 rounded hover:bg-rose-100 transition cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Block 1: Booking Transit Mode */}
              <BookingTransitModeSection
                transitMode={transitMode}
                onSelectTransitMode={setTransitMode}
                pickupLocation={pickupLocation}
                onPickupLocationChange={(val) => {
                  setPickupLocation(val);
                  if (serverError) setServerError(null);
                  if (errors.pickupLocation) {
                    setErrors((prev) => ({ ...prev, pickupLocation: undefined }));
                  }
                }}
                pickupCoords={pickupCoords}
                onPickupCoordsChange={setPickupCoords}
                destinationLocation={destinationLocation}
                onDestinationLocationChange={(val) => {
                  setDestinationLocation(val);
                  if (serverError) setServerError(null);
                  if (errors.destinationLocation) {
                    setErrors((prev) => ({ ...prev, destinationLocation: undefined }));
                  }
                }}
                destinationCoords={destinationCoords}
                onDestinationCoordsChange={setDestinationCoords}
                pickupDate={pickupDate}
                onPickupDateChange={(val) => {
                  setPickupDate(val);
                  if (serverError) setServerError(null);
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
                  if (serverError) setServerError(null);
                  if (errors.pickupTime) {
                    setErrors((prev) => ({ ...prev, pickupTime: undefined }));
                  }
                }}
                errors={errors}
              />

              {/* Block 2: Special Notes & Trip Instructions */}
              <TripSpecialNotesSection
                notes={tripNotes}
                onNotesChange={(val) => {
                  setTripNotes(val);
                  if (serverError) setServerError(null);
                  const notesError = validateSpecialNotes(val);
                  setErrors((prev) => ({ ...prev, tripNotes: notesError }));
                }}
                error={errors.tripNotes}
              />

              {/* Block 3: Company Vehicle Details & Driver Allocation */}
              <VehicleTierSelectionSection
                selectedCategory={vehicleCategory}
                onSelectCategory={setVehicleCategory}
                transmission={transmission}
                onChangeTransmission={setTransmission}
                fuelType={fuelType}
                onChangeFuelType={setFuelType}
              />

            </div>

            {/* Right Column: Sticky Summary & Guarantees */}
            <BookingSummarySidebar
              vehicleCategory={vehicleCategory}
              transmission={transmission}
              fuelType={fuelType}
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
        onClose={() => setSuccessModalOpen(false)}
        bookingRef={generatedBookingRef}
        status={submittedStatus}
        vehicleName={activeVehicle.name}
        transmission={transmission}
        fuelType={fuelType}
        reportingDate={pickupDate}
        reportingTime={pickupTime}
        pickupLocation={pickupLocation}
        destinationLocation={destinationLocation}
        tripNotes={tripNotes}
        onGoToDashboard={() => {
          setSuccessModalOpen(false);
          navigate(ROUTES.DASHBOARD);
        }}
      />
    </div>
  );
};

export default BookDriverPage;
