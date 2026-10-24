/**
 * TripHistoryView — SRP: Assembles the Trip History & Audit Archive domain components.
 * Adheres to SOLID principles:
 * - Single Responsibility: Coordinates trip state, filtering, and dossier inspection.
 * - Open/Closed: Extensible filter criteria and view mode switching without altering child components.
 * - Dependency Inversion: Driven by typed interfaces and data services.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import type { HistoryTrip, TripHistoryFilters, TripHistoryViewMode } from './tripHistoryTypes';
import { useTripHistory } from './useTripHistory';
import { exportTripsToCsv } from './tripHistoryExport';
import { TripHistoryKpiCards } from './TripHistoryKpiCards';
import { TripHistoryToolbar } from './TripHistoryToolbar';
import { TripCard } from './TripCard';
import { TripAuditDrawer } from './TripAuditDrawer';
import { TripHistoryEmptyState } from './TripHistoryEmptyState';
import { TripItineraryModal } from './TripItineraryModal';
import { toast } from '../../store/useToastStore';
import './tripHistory.css';

export const TripHistoryView: React.FC = () => {
  const navigate = useNavigate();

  // ── Component State ──────────────────────────────────────────────────────
  const [filters, setFilters] = useState<TripHistoryFilters>({
    search: '',
    period: 'this_month',
    vehicle: 'all',
    costCenter: 'all',
  });

  const [viewMode, setViewMode] = useState<TripHistoryViewMode>('ledger');
  const [selectedTrip, setSelectedTrip] = useState<HistoryTrip | null>(null);
  const [isItineraryOpen, setIsItineraryOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // ── Data Hook via Inversion of Control (DIP & OCP) ──────────────────────
  const { trips: filteredTrips, allTrips, stats } = useTripHistory(filters, viewMode);

  // ── Action Handlers ──────────────────────────────────────────────────────
  const handleFilterChange = (newFilters: Partial<TripHistoryFilters>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      period: 'this_month',
      vehicle: 'all',
      costCenter: 'all',
    });
    setViewMode('ledger');
  };

  const handleRepeatTrip = (trip: HistoryTrip) => {
    toast.info(
      `Re-initiating route ${trip.refCode} from ${trip.origin.address} to ${trip.destination.address}`,
      'Repeat Trip'
    );
    navigate(ROUTES.BOOK_DRIVER);
  };

  const handleExportCsv = () => {
    exportTripsToCsv(filteredTrips);
    toast.success('Official Trip History reconciliation export completed successfully (CSV).');
  };

  return (
    <div className="th-page">
      {/* 1. Header Bar with Actions */}
      <div className="th-header-row">
        <div className="th-title-group">
          <div className="th-title-line">
            <h1 className="th-main-title">Trip History &amp; Audit Archive</h1>
            <span className="th-journey-pill">
              <span className="th-journey-dot" />
              <span>128 Closed Journeys</span>
            </span>
          </div>
          <p className="th-subtitle">
            Search, reconcile, and download itemized trip sheets and verified OTP closure records.
          </p>
        </div>

        <div className="th-header-actions">
          <button
            type="button"
            className="th-btn-export"
            onClick={handleExportCsv}
          >
            <Download size={14} />
            <span>Export History (CSV)</span>
          </button>

          <button
            type="button"
            className="th-btn-book"
            onClick={() => navigate(ROUTES.BOOK_DRIVER)}
          >
            <Plus size={15} />
            <span>+ Book a Driver</span>
          </button>
        </div>
      </div>

      {/* 2. Top 4 KPI Metrics */}
      <TripHistoryKpiCards stats={stats} />

      {/* 3. Toolbar: Search, Filters & View Toggles */}
      <TripHistoryToolbar
        filters={filters}
        onFilterChange={handleFilterChange}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode);
          if (mode === 'itinerary') {
            setIsItineraryOpen(true);
          }
        }}
      />

      {/* 4. Main Body: Ledger Cards List + Sticky Audit Dossier */}
      <div className="th-body">
        {/* Left / Center Column: Cards or Empty State */}
        <div className="th-cards-col">
          {filteredTrips.length === 0 ? (
            <TripHistoryEmptyState onResetFilters={handleResetFilters} />
          ) : (
            <>
              {filteredTrips.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  isSelected={selectedTrip?.id === trip.id}
                  onSelect={(t) => setSelectedTrip(t)}
                  onRepeatTrip={handleRepeatTrip}
                />
              ))}

              {/* Pagination Bar */}
              <div className="th-pagination-bar">
                <span>
                  Showing 1-{filteredTrips.length} of 128 verified corporate journeys
                </span>

                <div className="th-page-controls">
                  <button
                    type="button"
                    className="th-page-btn"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} />
                  </button>

                  <button
                    type="button"
                    className={`th-page-btn ${currentPage === 1 ? 'active' : ''}`}
                    onClick={() => setCurrentPage(1)}
                  >
                    1
                  </button>
                  <button
                    type="button"
                    className={`th-page-btn ${currentPage === 2 ? 'active' : ''}`}
                    onClick={() => setCurrentPage(2)}
                  >
                    2
                  </button>
                  <button
                    type="button"
                    className={`th-page-btn ${currentPage === 3 ? 'active' : ''}`}
                    onClick={() => setCurrentPage(3)}
                  >
                    3
                  </button>
                  <span className="px-1 text-slate-400">...</span>
                  <button
                    type="button"
                    className="th-page-btn"
                    onClick={() => setCurrentPage(43)}
                  >
                    43
                  </button>

                  <button
                    type="button"
                    className="th-page-btn"
                    disabled={currentPage === 43}
                    onClick={() => setCurrentPage((p) => Math.min(43, p + 1))}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 5. Slide-over Details Drawer */}
      <TripAuditDrawer
        trip={selectedTrip}
        onClose={() => setSelectedTrip(null)}
        onPrint={() => window.print()}
        onDownloadPdf={() => {
          if (selectedTrip) {
            toast.success(`Dossier PDF for ${selectedTrip.refCode} queued for secure download.`);
          }
        }}
      />

      {/* 6. Executive Itinerary Pass Modal */}
      <TripItineraryModal
        isOpen={isItineraryOpen}
        onClose={() => {
          setIsItineraryOpen(false);
          setViewMode('ledger');
        }}
        trips={allTrips}
      />
    </div>
  );
};
