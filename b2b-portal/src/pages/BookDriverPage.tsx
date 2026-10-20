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
import { BookingSummarySidebar } from '../components/booking/BookingSummarySidebar';
import { BookingSuccessModal } from '../components/booking/BookingSuccessModal';

// Application Custom Hook (Single Responsibility Principle)
import { useBookDriverForm } from '../hooks/useBookDriverForm';

// Stylesheets
import '../components/dashboard/dashboard.css';
import '../components/booking/booking.css';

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

  // Form Logic & State extracted into custom hook conforming to SRP
  const {
    pickupLocation,
    setPickupLocation,
    pickupCoords,
    setPickupCoords,
    destinationLocation,
    setDestinationLocation,
    destinationCoords,
    setDestinationCoords,
    pickupDate,
    setPickupDate,
    pickupTime,
    setPickupTime,
    tripNotes,
    setTripNotes,
    selectedVehicleId,
    setSelectedVehicleId,
    vehicles,
    selectedVehicle,
    vehicleCategory,
    transmission,
    fuelType,
    activeVehicle,
    isLoadingVehicles,
    drafts,
    activeDraftId,
    isLoadingDrafts,
    handleSelectDraft,
    handleDeleteDraft,
    handleSaveDraft,
    refetchDrafts,
    errors,
    setErrors,
    isSubmitting,
    validateSpecialNotes,
    submitTripRequest,
    resetForm,
    successModalOpen,
    setSuccessModalOpen,
    submittedBooking,
    submittedStatus,
  } = useBookDriverForm();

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
              {/* Block 1: Booking Route & Vehicle Allocation */}
              <BookingTransitModeSection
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
                isLoadingVehicles={isLoadingVehicles}
                errors={errors}
                drafts={drafts}
                isLoadingDrafts={isLoadingDrafts}
                onSelectDraft={handleSelectDraft}
                onDeleteDraft={handleDeleteDraft}
                onRefreshDrafts={refetchDrafts}
                activeDraftId={activeDraftId}
              />

              {/* Block 2: Special Notes & Trip Instructions */}
              <TripSpecialNotesSection
                notes={tripNotes}
                onNotesChange={(val) => {
                  setTripNotes(val);
                  const notesError = validateSpecialNotes(val);
                  setErrors((prev) => ({ ...prev, tripNotes: notesError || undefined }));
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
              onSubmit={submitTripRequest}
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
        bookingRef={submittedBooking?.bookingRef || '#ORD-CONFIRMED'}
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
