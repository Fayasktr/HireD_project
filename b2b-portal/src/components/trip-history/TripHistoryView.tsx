/**
 * TripHistoryView — SRP: Assembles the Trip History & Audit Archive domain components.
 * Adheres to SOLID principles:
 * - Single Responsibility: Coordinates trip state, filtering, and dossier inspection.
 * - Open/Closed: Extensible filter criteria and view mode switching without altering child components.
 * - Dependency Inversion: Driven by typed interfaces and data services.
 */
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { TRIP_HISTORY_MOCK, TRIP_HISTORY_STATS } from './tripHistoryData';
import type { HistoryTrip, TripHistoryFilters, TripHistoryViewMode } from './tripHistoryTypes';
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
  const [selectedTrip, setSelectedTrip] = useState<HistoryTrip | null>(TRIP_HISTORY_MOCK[0] || null);
  const [isItineraryOpen, setIsItineraryOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // ── Filter Strategy ──────────────────────────────────────────────────────
  const filteredTrips = useMemo(() => {
    if (viewMode === 'empty') {
      return [];
    }

    return TRIP_HISTORY_MOCK.filter((trip) => {
      // Search matching (trip ref, passenger, driver, cost, addresses)
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase();
        const matchesRef = trip.refCode.toLowerCase().includes(q);
        const matchesPassenger = trip.passenger.name.toLowerCase().includes(q);
        const matchesDriver = trip.driver.name.toLowerCase().includes(q);
        const matchesCost = trip.fareLabel.toLowerCase().includes(q);
        const matchesOrigin = trip.origin.address.toLowerCase().includes(q);
        const matchesDest = trip.destination.address.toLowerCase().includes(q);
        if (!matchesRef && !matchesPassenger && !matchesDriver && !matchesCost && !matchesOrigin && !matchesDest) {
          return false;
        }
      }

      // Vehicle filter
      if (filters.vehicle !== 'all') {
        const v = trip.vehicle.name.toLowerCase();
        if (filters.vehicle === 'innova' && !v.includes('innova')) return false;
        if (filters.vehicle === 'camry' && !v.includes('camry')) return false;
        if (filters.vehicle === 'dzire' && !v.includes('dzire')) return false;
      }

      // Cost Center filter
      if (filters.costCenter !== 'all') {
        const c = trip.costCenter.toLowerCase();
        if (filters.costCenter === 'sales' && !c.includes('sales')) return false;
        if (filters.costCenter === 'client' && !c.includes('client') && !c.includes('exec-01')) return false;
        if (filters.costCenter === 'commute' && !c.includes('commute')) return false;
      }

      return true;
    });
  }, [filters, viewMode]);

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
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        'Trip ID,Category,Date,Passenger,Driver,Vehicle,Base Fare,Total Reconciled,Status,OTP Verified',
        ...filteredTrips.map(
          (t) =>
            `"${t.refCode}","${t.categoryDisplay}","${t.dateLabel}","${t.passenger.name}","${t.driver.name}","${t.vehicle.name} [${t.vehicle.plate}]",${t.fareBase},${t.fareTotal},"COMPLETED","YES [${t.otpCode}]"`
        ),
      ].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `HireD_Trip_History_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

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
      <TripHistoryKpiCards stats={TRIP_HISTORY_STATS} />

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

        {/* Right Column: Sticky Audit Dossier */}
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
      </div>

      {/* 5. Executive Itinerary Pass Modal */}
      <TripItineraryModal
        isOpen={isItineraryOpen}
        onClose={() => {
          setIsItineraryOpen(false);
          setViewMode('ledger');
        }}
        trips={TRIP_HISTORY_MOCK}
      />
    </div>
  );
};
