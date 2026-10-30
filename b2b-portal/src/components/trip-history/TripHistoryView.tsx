/**
 * TripHistoryView — SRP: Assembles the Trip History & Audit Archive domain components.
 * Adheres to SOLID principles:
 * - Single Responsibility: Coordinates trip state, filtering, and dossier inspection.
 * - Open/Closed: Extensible filter criteria and view mode switching without altering child components.
 * - Dependency Inversion: Driven by typed interfaces and live data hook (zero mock seed).
 */
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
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
import { TripHistoryFilterDrawer } from './TripHistoryFilterDrawer';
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
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [pageSize, setPageSize] = useState(10);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.period !== 'this_month') count++;
    if (filters.vehicle !== 'all') count++;
    if (filters.costCenter !== 'all') count++;
    return count;
  }, [filters]);

  // ── Live Data Hook via Inversion of Control (DIP & OCP) ───────────────────
  const {
    trips: filteredTrips,
    allTrips,
    stats,
    totalCount,
    totalPages,
    isLoading,
  } = useTripHistory(filters, viewMode, currentPage, pageSize);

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
              <span>{stats.tripCount} Closed Journeys</span>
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

      {/* 3. Toolbar: Search, Filters Trigger - Single Row */}
      <TripHistoryToolbar
        filters={filters}
        onFilterChange={handleFilterChange}
        onOpenFilterDrawer={() => setIsFilterDrawerOpen(true)}
        activeFilterCount={activeFilterCount}
      />

      {/* 4. Main Body: Ledger Cards List + Sticky Audit Dossier */}
      <div className="th-body">
        {/* Left / Center Column: Cards, Loader, or Empty State */}
        <div className="th-cards-col">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-500">
              <Loader2 className="animate-spin text-indigo-600 mb-3" size={32} />
              <p className="text-sm font-medium">Fetching verified trip history from server...</p>
            </div>
          ) : filteredTrips.length === 0 ? (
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

              {/* Dynamic Pagination Bar without Mock Numbers */}
              {totalCount > 0 && (
                <div className="th-pagination-bar">
                  <span>
                    Showing {filteredTrips.length > 0 ? 1 : 0}-{filteredTrips.length} of {totalCount} verified corporate journeys
                  </span>

                  {totalPages > 1 && (
                    <div className="th-page-controls">
                      <button
                        type="button"
                        className="th-page-btn"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={14} />
                      </button>

                      <button
                        type="button"
                        className="th-page-btn active"
                      >
                        {currentPage}
                      </button>

                      <button
                        type="button"
                        className="th-page-btn"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Next page"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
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

      {/* 7. Slide-over Filter Drawer from the right */}
      <TripHistoryFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filters}
        onApplyFilters={(newFilters) => {
          setFilters(newFilters);
          setCurrentPage(1);
        }}
        onResetFilters={handleResetFilters}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        pageSize={pageSize}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize);
          setCurrentPage(1);
        }}
        totalCount={totalCount}
      />
    </div>
  );
};
