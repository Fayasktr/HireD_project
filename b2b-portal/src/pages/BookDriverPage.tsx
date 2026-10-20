import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';
import {
  createTripRequestApi,
  TripRequestApiError,
  type CreateTripRequestPayload,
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
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  // Live Company Vehicles Query for sidebar badge synchronization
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
    staleTime: 30 * 1000,
  });

  const fleetCount = vehiclesQuery.data?.length ?? 0;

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
  const [vehicleId, setVehicleId] = useState('');

  // Submission State & Form Validation
  const [errors, setErrors] = useState<{
    pickupLocation?: string;
    destinationLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    tripNotes?: string;
    vehicleId?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<string>('RECEIVED');
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [generatedBookingRef, setGeneratedBookingRef] = useState('');

  const availableVehicles = (vehiclesQuery.data ?? []).filter((vehicle) => vehicle.status === 'available');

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

    if (!vehicleId) {
      newErrors.vehicleId = 'Select an available company vehicle.';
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

  const submitTripRequest = async (isDraft: boolean) => {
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
        vehicleId,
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
            if (item.field === 'vehicleId') mappedErrors.vehicleId = item.message;
          });
          setErrors((prev) => ({ ...prev, ...mappedErrors }));
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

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
        fleetCount={fleetCount}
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
              {/* Block 1: Booking Transit Mode */}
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
                errors={errors}
              />

              <section className="booking-section-card" aria-labelledby="section-fleet-vehicle-title">
                <div className="booking-section-header">
                  <div>
                    <h2 id="section-fleet-vehicle-title" className="booking-section-title">
                      2. Select Company Vehicle
                    </h2>
                    <p className="booking-section-hint mt-2">
                      Choose the available fleet vehicle that needs a driver.
                    </p>
                  </div>
                </div>
                <div className="booking-section-body">
                  <div className="form-field-group">
                    <label className="form-field-label" htmlFor="company-vehicle">
                      COMPANY VEHICLE
                    </label>
                    <div className={`form-input-container ${errors.vehicleId ? 'has-error' : ''}`}>
                      <select
                        id="company-vehicle"
                        value={vehicleId}
                        onChange={(event) => {
                          const selectedId = event.target.value;
                          setVehicleId(selectedId);
                          const selectedVehicle = availableVehicles.find((vehicle) => vehicle.id === selectedId);
                          if (selectedVehicle) {
                            setVehicleCategory(selectedVehicle.vehicleType);
                            setTransmission(selectedVehicle.transmission);
                            setFuelType(selectedVehicle.fuelType === 'electric' ? 'electric' : 'non-electric');
                          }
                          if (errors.vehicleId) {
                            setErrors((previous) => ({ ...previous, vehicleId: undefined }));
                          }
                        }}
                        disabled={vehiclesQuery.isLoading || availableVehicles.length === 0}
                      >
                        <option value="">
                          {vehiclesQuery.isLoading
                            ? 'Loading available vehicles…'
                            : availableVehicles.length === 0
                              ? 'No available vehicles in your fleet'
                              : 'Select a vehicle'}
                        </option>
                        {availableVehicles.map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.makeAndModel} — {vehicle.registrationNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.vehicleId && <p className="field-error-message">{errors.vehicleId}</p>}
                  </div>
                </div>
              </section>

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
