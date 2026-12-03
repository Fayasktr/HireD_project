import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  SlidersHorizontal,
  Car,
  Calendar,
  RotateCcw,
  Check,
  Search,
  Hash,
  Loader2,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type { CompanyVehicle } from '../../types/vehicle';
import type { RequestStatus } from './myRequestsTypes';
import {
  B2B_TRIP_CATEGORIES,
  TRIP_CATEGORY_META,
  type B2BTripCategory,
} from '../../constants/tripCategories';
import { ORDER_STATUS } from '../../constants/orderStatuses';
import { useDebounce } from '../../hooks/useDebounce';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';
import { formatDateDMY } from '../../utils/dateUtils';

export interface FilterValues {
  status?: RequestStatus;
  category?: 'ALL' | B2BTripCategory;
  vehicleId: string;
  dateFilterMode: 'all' | 'today' | 'custom';
  customDate: string;
  pageSize: number;
}

export interface RequestFiltersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  fleetVehicles: CompanyVehicle[];
  appliedFilters: FilterValues;
  onApplyFilters: (filters: FilterValues) => void;
  todayDateStr: string;
  totalResults?: number;
}

interface RequestFiltersDrawerContentProps extends Omit<RequestFiltersDrawerProps, 'isOpen'> {
  isClosing?: boolean;
}

const RequestFiltersDrawerContent: React.FC<RequestFiltersDrawerContentProps> = ({
  onClose,
  fleetVehicles,
  appliedFilters,
  onApplyFilters,
  todayDateStr,
  totalResults,
  isClosing = false,
}) => {
  // Local staged/draft filter state - initialized from appliedFilters on mount
  // Changes only persist and fire API requests when user hits "Apply & View"
  const [draftStatus, setDraftStatus] = useState<RequestStatus>(appliedFilters.status || 'ALL');
  const [draftCategory, setDraftCategory] = useState<'ALL' | B2BTripCategory>(
    appliedFilters.category || 'ALL'
  );
  const [draftVehicleId, setDraftVehicleId] = useState<string>(appliedFilters.vehicleId);
  const [draftDateFilterMode, setDraftDateFilterMode] = useState<'all' | 'today' | 'custom'>(
    appliedFilters.dateFilterMode
  );
  const [draftCustomDate, setDraftCustomDate] = useState<string>(appliedFilters.customDate);
  const [draftPageSize, setDraftPageSize] = useState<number>(appliedFilters.pageSize);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const openDateSelector = () => {
    if (dateInputRef.current) {
      try {
        dateInputRef.current.showPicker();
      } catch {
        dateInputRef.current.focus();
      }
    }
  };

  const handleSelectCustomDate = () => {
    setDraftDateFilterMode('custom');
    if (!draftCustomDate) {
      setDraftCustomDate(todayDateStr);
    }
    try {
      dateInputRef.current?.showPicker();
    } catch {
      setTimeout(() => openDateSelector(), 50);
    }
  };

  // Debounced search for the internal fleet vehicle list
  const [vehicleSearch, setVehicleSearch] = useState('');
  const debouncedVehicleSearch = useDebounce(vehicleSearch, 250);
  const isVehicleSearching = vehicleSearch.trim() !== debouncedVehicleSearch.trim();

  // Close on Escape key (discards unapplied draft changes)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Filter vehicles by debounced query
  const filteredVehicles = fleetVehicles.filter(
    (v) =>
      v.makeAndModel.toLowerCase().includes(debouncedVehicleSearch.toLowerCase()) ||
      v.registrationNumber.toLowerCase().includes(debouncedVehicleSearch.toLowerCase())
  );

  // Active staged count in drawer header
  const draftActiveCount =
    (draftStatus !== 'ALL' ? 1 : 0) +
    (draftCategory !== 'ALL' ? 1 : 0) +
    (draftVehicleId ? 1 : 0) +
    (draftDateFilterMode === 'today' || (draftDateFilterMode === 'custom' && draftCustomDate) ? 1 : 0) +
    (draftPageSize !== 5 ? 1 : 0);

  // Check if draft has unsaved changes compared to applied filters
  const hasChanges =
    draftStatus !== (appliedFilters.status || 'ALL') ||
    draftCategory !== (appliedFilters.category || 'ALL') ||
    draftVehicleId !== appliedFilters.vehicleId ||
    draftDateFilterMode !== appliedFilters.dateFilterMode ||
    draftCustomDate !== appliedFilters.customDate ||
    draftPageSize !== appliedFilters.pageSize;

  const handleResetDraft = () => {
    setDraftStatus('ALL');
    setDraftCategory('ALL');
    setDraftVehicleId('');
    setDraftDateFilterMode('all');
    setDraftCustomDate('');
    setDraftPageSize(5);
  };

  const handleApply = () => {
    onApplyFilters({
      status: draftStatus,
      category: draftCategory,
      vehicleId: draftVehicleId,
      dateFilterMode: draftDateFilterMode,
      customDate: draftCustomDate,
      pageSize: draftPageSize,
    });
  };

  return (
    <>
      {/* Backdrop - clicking closes without applying draft changes */}
      <div
        className={`drawer-backdrop ${isClosing ? 'drawer-backdrop-closing' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Filter Panel */}
      <aside
        className={`details-drawer-panel ${isClosing ? 'drawer-panel-closing' : ''}`}
        role="dialog"
        aria-label="Filter Transportation Requests"
        style={{ width: '480px' }}
      >
        {/* Header */}
        <div className="drawer-header">
          <div className="drawer-header-left">
            <div className="drawer-title-row">
              <div className="w-8 h-8 rounded-lg bg-[#F3E8FA] border border-[#6F2794]/20 flex items-center justify-center text-[#6F2794]">
                <SlidersHorizontal size={16} />
              </div>
              <h2 className="drawer-title">Filter Requests</h2>
              {draftActiveCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F3E8FA] text-[#6F2794] border border-[#6F2794]/20">
                  {draftActiveCount} active
                </span>
              )}
            </div>
            <p className="drawer-subtitle">
              Configure parameters below and click &ldquo;Apply &amp; View&rdquo; to send the request
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="drawer-close-btn"
            aria-label="Close filters drawer without applying"
            title="Discard changes and close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Staged Filter Form Sections */}
        <div className="drawer-body-scrollable">
          {/* Section 0: Request Status */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <CheckCircle2 size={15} className="text-[#6F2794]" />
              <span>Request Status</span>
              {draftStatus !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDraftStatus('ALL')}
                  className="ml-auto text-[11px] text-[#6F2794] hover:underline cursor-pointer font-semibold"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { value: 'ALL', label: 'All Statuses', fullWidth: true },
                { value: ORDER_STATUS.RECEIVED, label: 'Pending Review' },
                { value: ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL, label: 'Credit Hold' },
                { value: ORDER_STATUS.ACCEPTED, label: 'Accepted' },
                { value: ORDER_STATUS.DRIVER_ASSIGNED, label: 'Driver Assigned' },
                { value: ORDER_STATUS.ONGOING, label: 'Ongoing' },
                { value: ORDER_STATUS.COMPLETED, label: 'Completed' },
                { value: ORDER_STATUS.REJECTED, label: 'Rejected' },
                { value: ORDER_STATUS.CANCELLED, label: 'Cancelled' },
              ].map((opt) => {
                const isSelected = draftStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraftStatus(opt.value as RequestStatus)}
                    className={`${opt.fullWidth ? 'col-span-2 ' : ''}p-2 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check size={13} className="text-[#6F2794] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 1: Trip Category */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Layers size={15} className="text-[#6F2794]" />
              <span>Trip Category</span>
              {draftCategory !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDraftCategory('ALL')}
                  className="ml-auto text-[11px] text-[#6F2794] hover:underline cursor-pointer font-semibold"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Filter by trip category">
              <button
                type="button"
                onClick={() => setDraftCategory('ALL')}
                className={`col-span-2 p-2 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between cursor-pointer ${
                  draftCategory === 'ALL'
                    ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">All Categories</span>
                {draftCategory === 'ALL' && <Check size={13} className="text-[#6F2794] shrink-0" />}
              </button>
              {B2B_TRIP_CATEGORIES.map((categoryId) => {
                const isSelected = draftCategory === categoryId;
                return (
                  <button
                    key={categoryId}
                    type="button"
                    onClick={() => setDraftCategory(categoryId)}
                    className={`p-2 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{TRIP_CATEGORY_META[categoryId].label}</span>
                    {isSelected && <Check size={13} className="text-[#6F2794] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 1: Fleet Vehicle Filter */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Car size={15} className="text-[#6F2794]" />
              <span>Assigned Fleet Vehicle</span>
            </div>

            {/* Debounced Vehicle Search (when more than 3 vehicles) */}
            {fleetVehicles.length > 3 && (
              <div className="relative">
                {isVehicleSearching ? (
                  <Loader2
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6F2794] animate-spin"
                  />
                ) : (
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                )}
                <input
                  type="text"
                  value={vehicleSearch}
                  onChange={(e) => setVehicleSearch(e.target.value)}
                  placeholder="Search vehicles by model or reg number..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#6F2794] focus:bg-white text-slate-700 transition"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
              {/* Option: All Vehicles */}
              <label
                className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                  !draftVehicleId
                    ? 'border-[#6F2794] bg-[#F3E8FA]/50 text-[#6F2794] font-semibold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="vehicleFilter"
                    checked={!draftVehicleId}
                    onChange={() => setDraftVehicleId('')}
                    className="accent-[#6F2794]"
                  />
                  <span>All Fleet Vehicles ({fleetVehicles.length})</span>
                </div>
                {!draftVehicleId && <Check size={14} className="text-[#6F2794]" />}
              </label>

              {/* List of Fleet Vehicles */}
              {filteredVehicles.map((vehicle) => {
                const isSelected = draftVehicleId === vehicle.id;
                return (
                  <label
                    key={vehicle.id}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                      isSelected
                        ? 'border-[#6F2794] bg-[#F3E8FA]/50 text-[#6F2794] font-semibold shadow-xs'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="radio"
                        name="vehicleFilter"
                        checked={isSelected}
                        onChange={() => setDraftVehicleId(vehicle.id)}
                        className="accent-[#6F2794] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {vehicle.makeAndModel}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {vehicle.registrationNumber} • {vehicle.fuelType}
                        </p>
                      </div>
                    </div>
                    {isSelected && <Check size={14} className="text-[#6F2794] shrink-0" />}
                  </label>
                );
              })}

              {filteredVehicles.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-3">
                  No vehicles match &ldquo;{debouncedVehicleSearch}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Section 2: Date & Scheduling Filter */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Calendar size={15} className="text-[#6F2794]" />
              <span>Scheduled Date</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDraftDateFilterMode('all')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                  draftDateFilterMode === 'all'
                    ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                All Dates
              </button>

              <button
                type="button"
                onClick={() => setDraftDateFilterMode('today')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                  draftDateFilterMode === 'today'
                    ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Today Only
              </button>

              <button
                type="button"
                onClick={handleSelectCustomDate}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                  draftDateFilterMode === 'custom'
                    ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Custom Date
              </button>
            </div>

            {/* Custom Date Input */}
            <div
              className={`overflow-hidden transition-all duration-400 ease-in-out flex flex-col gap-1.5 ${
                draftDateFilterMode === 'custom'
                  ? 'max-h-36 opacity-100 mt-2 pt-2 border-t border-slate-100'
                  : 'max-h-0 opacity-0 mt-0 pt-0 border-t-0 pointer-events-none'
              }`}
            >
              <label
                htmlFor="filter-custom-date"
                className="text-[11px] font-semibold text-slate-600 cursor-pointer"
                onClick={openDateSelector}
              >
                Select Specific Date
              </label>
              <div
                className="relative cursor-pointer"
                onClick={openDateSelector}
              >
                <input
                  ref={dateInputRef}
                  id="filter-custom-date"
                  type="date"
                  value={draftCustomDate}
                  onChange={(e) => setDraftCustomDate(e.target.value)}
                  onClick={(e) => {
                    e.stopPropagation();
                    openDateSelector();
                  }}
                  onFocus={openDateSelector}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#6F2794] focus:bg-white text-slate-800 cursor-pointer"
                />
              </div>
            </div>

            {draftDateFilterMode === 'today' && (
              <p className="text-[11px] text-slate-500 italic">
                Scheduled for today ({formatDateDMY(todayDateStr)}).
              </p>
            )}
          </div>

          {/* Section 3: Page Size & Density */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Hash size={15} className="text-[#6F2794]" />
              <span>Results Per Page</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 20, 50].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setDraftPageSize(size)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                    draftPageSize === size
                      ? 'border-[#6F2794] bg-[#F3E8FA] text-[#6F2794] shadow-xs'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {size} per page
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Default is 5 items per page conforming to company orders API contract.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="drawer-footer">
          <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
            <span>
              {totalResults !== undefined ? `${totalResults} total requests found` : 'Staged filters'}
            </span>
            {draftActiveCount > 0 && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-semibold transition cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Reset all filters</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`flex-1 py-2 px-4 rounded-xl text-white font-semibold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                hasChanges
                  ? 'bg-[#6F2794] hover:bg-[#5B1F7A] ring-2 ring-[#6F2794]/30 ring-offset-1'
                  : 'bg-[#6F2794] hover:bg-[#5B1F7A]'
              }`}
            >
              <Check size={14} />
              <span>Apply &amp; View</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export const RequestFiltersDrawer: React.FC<RequestFiltersDrawerProps> = (props) => {
  const { shouldRender, isClosing } = useAnimatedPresence(props.isOpen, 400);
  const [openSessionKey, setOpenSessionKey] = useState(0);
  const [prevIsOpen, setPrevIsOpen] = useState(props.isOpen);

  // Remount drawer draft state on every open transition even within exit animation
  if (props.isOpen !== prevIsOpen) {
    setPrevIsOpen(props.isOpen);
    if (props.isOpen) {
      setOpenSessionKey((k) => k + 1);
    }
  }

  if (!shouldRender) return null;
  return <RequestFiltersDrawerContent key={openSessionKey} {...props} isClosing={isClosing} />;
};
