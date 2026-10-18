import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';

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

export const BookDriverPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const logout = useAuthStore((state) => state.logout);

  const companyName = company?.companyName || user?.companyName || 'ABC Technologies';
  const userRole = user?.role || 'Transport Admin';

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Transit Mode State: Currently Point-to-Point only
  const [transitMode, setTransitMode] = useState<TransitMode>('point-to-point');
  const [pickupLocation, setPickupLocation] = useState('HQ Campus, Gate 2');
  const [pickupCoords, setPickupCoords] = useState<LocationCoordinate>({
    address: 'HQ Campus, Gate 2',
    lat: 12.9716,
    lng: 77.5946,
  });
  const [destinationLocation, setDestinationLocation] = useState('Kempegowda Airport, Terminal 1');
  const [destinationCoords, setDestinationCoords] = useState<LocationCoordinate>({
    address: 'Kempegowda Airport, Terminal 1',
    lat: 13.1986,
    lng: 77.7066,
  });
  const [pickupDate, setPickupDate] = useState('2026-10-05');
  const [pickupTime, setPickupTime] = useState('14:30');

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

    // 3. Reporting Date mandatory
    if (!pickupDate || !pickupDate.trim()) {
      newErrors.pickupDate = 'Reporting date is required.';
    }

    // 4. Reporting Time mandatory
    if (!pickupTime || !pickupTime.trim()) {
      newErrors.pickupTime = 'Reporting time is required.';
    }

    // 5. Special Notes: optional, but if entered, must contain at least 2 characters and no empty spaces allowed
    if (tripNotes && tripNotes.length > 0) {
      const trimmedNotes = tripNotes.trim();
      if (trimmedNotes.length === 0) {
        newErrors.tripNotes = 'Special notes cannot consist of empty spaces only.';
      } else if (trimmedNotes.length < 2) {
        newErrors.tripNotes = 'Special notes must contain at least 2 characters.';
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

  const handleSubmitBooking = () => {
    if (!validateForm()) {
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const randomRef = `#REQ-${Math.floor(8000 + Math.random() * 1000)}`;
      setGeneratedBookingRef(randomRef);
      setSuccessModalOpen(true);
    }, 700);
  };

  const handleSaveDraft = () => {
    alert('Transportation request template saved to draft catalog successfully!');
  };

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
                  if (errors.pickupDate) {
                    setErrors((prev) => ({ ...prev, pickupDate: undefined }));
                  }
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

              {/* Block 2: Special Notes & Trip Instructions */}
              <TripSpecialNotesSection
                notes={tripNotes}
                onNotesChange={(val) => {
                  setTripNotes(val);
                  if (val.length > 0) {
                    const trimmed = val.trim();
                    if (trimmed.length === 0) {
                      setErrors((prev) => ({ ...prev, tripNotes: 'Special notes cannot consist of empty spaces only.' }));
                    } else if (trimmed.length < 2) {
                      setErrors((prev) => ({ ...prev, tripNotes: 'Special notes must contain at least 2 characters.' }));
                    } else {
                      setErrors((prev) => ({ ...prev, tripNotes: undefined }));
                    }
                  } else {
                    setErrors((prev) => ({ ...prev, tripNotes: undefined }));
                  }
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
        vehicleName={activeVehicle.name}
        transmission={transmission}
        fuelType={fuelType}
        reportingDate={pickupDate}
        reportingTime={pickupTime}
        pickupLocation={pickupLocation}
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
