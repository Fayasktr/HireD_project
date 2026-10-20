import React, { useState, useMemo } from 'react';
import {
  CarFront,
  Car,
  Users,
  Plus,
  Search,
  RotateCcw,
  Edit2,
  Trash2,
  Zap,
  Fuel,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
  SlidersHorizontal,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import type {
  CompanyVehicle,
  VehicleCategory,
  VehicleFuelType,
  VehicleStatus,
} from './fleetTypes';
import { AddVehicleModal } from './AddVehicleModal';
import { DeleteVehicleModal } from './DeleteVehicleModal';
import { VehicleFilterDrawer, type FleetFilters } from './VehicleFilterDrawer';
import { Pagination, toast } from '../ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import {
  getCompanyVehiclesApi,
  updateCompanyVehicleApi,
  mapBackendVehicleToCompanyVehicle,
  VehicleApiError,
  type GetVehiclesQueryParams,
  type VehiclesPagination,
} from '../../services/vehicleService';
import { useDebounce } from '../../hooks/useDebounce';

export interface FleetManagementSectionProps {
  /** Full list of company vehicles for top KPI statistics */
  vehicles?: CompanyVehicle[];
  /** Parent-level initial loading indicator */
  isLoading?: boolean;
  onAddVehicle: (vehicle: CompanyVehicle) => void;
  onEditVehicle: (vehicle: CompanyVehicle) => void;
  onDeleteVehicle: (vehicleId: string) => void;
}

export const FleetManagementSection: React.FC<FleetManagementSectionProps> = ({
  vehicles: initialVehicles = [],
  isLoading: isParentLoading = false,
  onAddVehicle,
  onEditVehicle,
  onDeleteVehicle,
}) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CompanyVehicle | null>(null);
  const [vehicleToDelete, setVehicleToDelete] = useState<CompanyVehicle | null>(null);
  const [isDeletingVehicle, setIsDeletingVehicle] = useState(false);
  const [togglingVehicleId, setTogglingVehicleId] = useState<string | null>(null);

  // Search State with 400ms Debounce
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 400);

  // Filter Drawer State
  const [filters, setFilters] = useState<FleetFilters>({
    status: 'all',
    category: 'all',
    fuelType: 'all',
    transmission: 'all',
  });
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // Server-driven Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleApplyFilters = (newFilters: FleetFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.status !== 'all') count++;
    if (filters.category !== 'all') count++;
    if (filters.fuelType !== 'all') count++;
    if (filters.transmission !== 'all') count++;
    return count;
  }, [filters]);

  const hasActiveFilters = searchQuery.trim() !== '' || activeFilterCount > 0;

  const resetFilters = () => {
    setSearchQuery('');
    setFilters({
      status: 'all',
      category: 'all',
      fuelType: 'all',
      transmission: 'all',
    });
    setCurrentPage(1);
  };

  // Build query parameters for backend search & filter API
  const queryParams: GetVehiclesQueryParams = useMemo(() => {
    const params: GetVehiclesQueryParams = {
      page: currentPage,
      limit: pageSize,
    };

    const trimmedSearch = debouncedSearch.trim();
    if (trimmedSearch) {
      params.search = trimmedSearch;
    }

    if (filters.status === 'available') {
      params.isAvailable = 'true';
    } else if (filters.status === 'on_trip') {
      params.isAvailable = 'false';
    }

    if (filters.category !== 'all') {
      params.vehicleType = filters.category;
    }

    if (filters.transmission !== 'all') {
      params.transmission = filters.transmission;
    }

    if (filters.fuelType !== 'all') {
      params.fuelType = filters.fuelType;
    }

    return params;
  }, [currentPage, pageSize, debouncedSearch, filters]);

  // Execute backend search and filter via React Query
  const {
    data: apiResponse,
    isLoading: isBackendLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['companyVehicles', 'search', queryParams, accessToken],
    queryFn: () => getCompanyVehiclesApi(queryParams, accessToken || undefined),
    enabled: Boolean(accessToken),
    placeholderData: (previousData) => previousData,
    staleTime: 10 * 1000,
  });

  // Extract mapped vehicle objects from backend response
  const backendVehicles: CompanyVehicle[] = useMemo(() => {
    if (!apiResponse) return [];
    const rawList = Array.isArray(apiResponse.data?.vehicles)
      ? apiResponse.data.vehicles
      : Array.isArray(apiResponse.data)
      ? (apiResponse.data as any)
      : [];
    return rawList.map(mapBackendVehicleToCompanyVehicle);
  }, [apiResponse]);

  // Extract pagination details from backend response
  const pagination: VehiclesPagination = useMemo(() => {
    if (apiResponse?.data?.pagination) {
      return apiResponse.data.pagination;
    }
    return {
      total: backendVehicles.length,
      page: currentPage,
      limit: pageSize,
      totalPages: Math.max(1, Math.ceil(backendVehicles.length / pageSize)),
    };
  }, [apiResponse, backendVehicles.length, currentPage, pageSize]);

  // Determine vehicles to render
  const displayedVehicles = apiResponse ? backendVehicles : initialVehicles;
  const totalMatching = apiResponse?.data?.pagination?.total ?? (apiResponse ? backendVehicles.length : displayedVehicles.length);
  const totalPages = Math.max(1, pagination.totalPages || Math.ceil(totalMatching / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  // Search input typing or in-flight debounce/fetching status
  const isSearching =
    searchQuery.trim() !== debouncedSearch.trim() ||
    (isFetching && !isBackendLoading);

  // KPI Computations from full fleet list (Total, Available, On Trip)
  const fullFleetList = initialVehicles.length > 0 ? initialVehicles : displayedVehicles;
  const stats = useMemo(() => {
    const total = fullFleetList.length;
    const available = fullFleetList.filter((v) => v.status === 'available').length;
    const onTrip = fullFleetList.filter((v) => v.status === 'on_trip').length;

    return { total, available, onTrip };
  }, [fullFleetList]);

  const handleOpenAdd = () => {
    setEditingVehicle(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (v: CompanyVehicle) => {
    setEditingVehicle(v);
    setIsModalOpen(true);
  };

  const handleModalSave = (v: CompanyVehicle) => {
    if (editingVehicle) {
      onEditVehicle(v);
    } else {
      onAddVehicle(v);
    }
  };

  const handleToggleAvailability = async (vehicle: CompanyVehicle) => {
    const newAvailable = vehicle.status !== 'available';
    setTogglingVehicleId(vehicle.id);
    try {
      const response = await updateCompanyVehicleApi(
        vehicle.id,
        { isAvailable: newAvailable },
        accessToken || undefined
      );
      const updatedVehicle = mapBackendVehicleToCompanyVehicle(response.data.vehicle);
      onEditVehicle(updatedVehicle);
      queryClient.invalidateQueries({ queryKey: ['companyVehicles'] });
      toast.success(
        newAvailable ? 'Vehicle Available' : 'Vehicle Unavailable',
        `${vehicle.makeAndModel} (${vehicle.registrationNumber}) is now ${
          newAvailable ? 'available for dispatch' : 'marked as unavailable'
        }.`
      );
    } catch (err: unknown) {
      if (err instanceof VehicleApiError) {
        if (err.statusCode === 404) {
          toast.error(
            'Vehicle Not Found (404)',
            err.message || 'The vehicle does not exist, belongs to another company, or was already deleted.'
          );
        } else if (err.statusCode === 401) {
          toast.error('Unauthorized (401)', err.message);
        } else {
          toast.error('Update Failed', err.message);
        }
      } else {
        toast.error('Update Failed', (err as Error).message || 'Unable to update vehicle availability.');
      }
    } finally {
      setTogglingVehicleId(null);
    }
  };

  const handleConfirmDelete = async (vehicle: CompanyVehicle) => {
    try {
      setIsDeletingVehicle(true);
      await onDeleteVehicle(vehicle.id);
      toast.success(
        'Vehicle Deleted',
        `${vehicle.makeAndModel} (${vehicle.registrationNumber}) has been deleted successfully.`
      );
      setVehicleToDelete(null);
    } catch (err: unknown) {
      if (err instanceof VehicleApiError) {
        if (err.statusCode === 404) {
          toast.error(
            'Vehicle Not Found (404)',
            err.message || 'The vehicle does not exist, belongs to another company, or was already deleted.'
          );
        } else if (err.statusCode === 401) {
          toast.error('Unauthorized (401)', err.message);
        } else {
          toast.error('Deletion Failed', err.message);
        }
      } else {
        toast.error(
          'Deletion Failed',
          (err as Error).message || 'Unable to delete vehicle. Please try again.'
        );
      }
    } finally {
      setIsDeletingVehicle(false);
    }
  };

  const getStatusBadge = (status: VehicleStatus) => {
    switch (status) {
      case 'available':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Available
          </span>
        );
      case 'on_trip':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock size={12} className="text-blue-500" />
            On Trip
          </span>
        );
      default:
        return null;
    }
  };

  const getCategoryLabel = (cat: VehicleCategory) => {
    switch (cat) {
      case 'sedan':
        return 'Executive Sedan';
      case 'suv':
        return 'SUV / MUV';
      case 'luxury':
        return 'Luxury / Premium';
      case 'hatchback':
        return 'Hatchback / Compact';
      case 'van':
        return 'Commercial Van / Shuttle';
      default:
        return cat;
    }
  };

  const getFuelBadge = (fuel: VehicleFuelType) => {
    switch (fuel) {
      case 'electric':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Zap size={11} className="text-emerald-600" /> EV
          </span>
        );
      case 'cng':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
            CNG
          </span>
        );
      case 'diesel':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <Fuel size={11} className="text-amber-600" /> Diesel
          </span>
        );
      case 'petrol':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Fuel size={11} className="text-blue-600" /> Petrol
          </span>
        );
    }
  };

  const getCategoryIcon = (cat: VehicleCategory) => {
    switch (cat) {
      case 'luxury':
        return Sparkles;
      case 'van':
        return Users;
      case 'suv':
        return Car;
      case 'sedan':
      case 'hatchback':
      default:
        return CarFront;
    }
  };

  const isInitialLoading = (isBackendLoading || isParentLoading) && !apiResponse;

  return (
    <div className="fleet-view-container">
      {/* 1. Header Banner */}
      <div className="fleet-header-banner">
        <div className="fleet-header-left">
          <div className="fleet-header-icon">
            <CarFront size={22} />
          </div>
          <div>
            <div className="fleet-header-title-row">
              <h1 className="fleet-header-title">Corporate Fleet Management</h1>
              <span className="fleet-header-badge">
                {hasActiveFilters ? `${totalMatching} Matching` : `${stats.total} Vehicles`}
              </span>
            </div>
            <p className="fleet-header-subtitle">
              Register, monitor, and assign company-owned &amp; leased vehicles for instant chauffeur dispatch.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="fleet-add-btn"
          id="btn-add-new-vehicle"
          aria-label="Add New Corporate Vehicle"
        >
          <span className="fleet-add-btn-icon" aria-hidden="true">
            <Plus size={15} strokeWidth={2.8} />
          </span>
          <span>Add New Vehicle</span>
        </button>
      </div>

      {/* 2. Fleet KPI Summary Cards (Minimal, Focused & Compact) */}
      <section className="kpi-cards-grid kpi-3-cols" aria-label="Fleet Key Performance Indicators">
        {/* Total Registered Vehicles */}
        <div className="fleet-stat-card">
          <div className="fleet-stat-icon-wrap bg-indigo-50 text-[#3B50F0]">
            <CarFront size={16} />
          </div>
          <div className="fleet-stat-content">
            <span className="fleet-stat-label">Total Registered</span>
            <span className="fleet-stat-value text-slate-900">{stats.total}</span>
          </div>
        </div>

        {/* Available Now */}
        <div className="fleet-stat-card">
          <div className="fleet-stat-icon-wrap bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={16} />
          </div>
          <div className="fleet-stat-content">
            <span className="fleet-stat-label">Available Now</span>
            <span className="fleet-stat-value text-emerald-600">{stats.available}</span>
          </div>
        </div>

        {/* In Transit / On Trip */}
        <div className="fleet-stat-card">
          <div className="fleet-stat-icon-wrap bg-blue-50 text-blue-600">
            <Clock size={16} />
          </div>
          <div className="fleet-stat-content">
            <span className="fleet-stat-label">In Transit / On Trip</span>
            <span className="fleet-stat-value text-blue-600">{stats.onTrip}</span>
          </div>
        </div>
      </section>

      {/* 3. Unified Fleet Card (Integrated Toolbar & Table) */}
      <div className="fleet-card">
        {/* Search & Filter Toolbar */}
        <div className="fleet-toolbar">
          {/* Search Box with Debounce and Live Spinner */}
          <div className="fleet-search-box">
            {isSearching ? (
              <div className="absolute left-3 top-3 text-[#3B50F0] animate-spin" aria-hidden="true">
                <Loader2 size={15} />
              </div>
            ) : (
              <Search size={15} className="absolute left-3 top-3 text-slate-400 pointer-events-none" aria-hidden="true" />
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by vehicle make, model, or plate number..."
              className="fleet-search-input"
              aria-label="Search corporate fleet"
              id="vehicle-backend-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                title="Clear search"
                aria-label="Clear search query"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Trigger Button & Reset */}
          <div className="flex items-center gap-2">
            {/* Filter Trigger Button */}
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              className={`fleet-filter-trigger-btn ${activeFilterCount > 0 ? 'active' : ''}`}
              title="Open filter options"
              aria-label="Open filter options"
            >
              <SlidersHorizontal size={15} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="fleet-filter-badge">{activeFilterCount}</span>
              )}
            </button>

            {/* Reset Filter Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="fleet-reset-btn"
                title="Reset search and all filters"
                aria-label="Reset search and all active filters"
              >
                <RotateCcw size={13.5} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Chips Bar */}
        {activeFilterCount > 0 && (
          <div className="fleet-active-chips-row">
            <span className="text-[11px] font-semibold text-slate-500">Active:</span>
            {filters.status !== 'all' && (
              <span className="fleet-active-chip">
                <span>Status: {filters.status === 'available' ? 'Available' : 'On Trip'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, status: 'all' }));
                    setCurrentPage(1);
                  }}
                  className="fleet-active-chip-remove"
                  title="Remove status filter"
                  aria-label="Remove status filter"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            {filters.category !== 'all' && (
              <span className="fleet-active-chip">
                <span>Category: {getCategoryLabel(filters.category)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, category: 'all' }));
                    setCurrentPage(1);
                  }}
                  className="fleet-active-chip-remove"
                  title="Remove category filter"
                  aria-label="Remove category filter"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            {filters.fuelType !== 'all' && (
              <span className="fleet-active-chip uppercase">
                <span>Fuel: {filters.fuelType}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, fuelType: 'all' }));
                    setCurrentPage(1);
                  }}
                  className="fleet-active-chip-remove"
                  title="Remove fuel filter"
                  aria-label="Remove fuel filter"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            {filters.transmission !== 'all' && (
              <span className="fleet-active-chip capitalize">
                <span>Transmission: {filters.transmission}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, transmission: 'all' }));
                    setCurrentPage(1);
                  }}
                  className="fleet-active-chip-remove"
                  title="Remove transmission filter"
                  aria-label="Remove transmission filter"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="fleet-active-clear-all"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Vehicles Display State: Loading, Error, Empty, or Cards Grid */}
        {isInitialLoading ? (
          /* Loading Skeletons */
          <div className="fleet-cards-grid">
            {Array.from({ length: pageSize }).map((_, idx) => (
              <div
                key={idx}
                className="fleet-vehicle-card animate-pulse"
                style={{ minHeight: '190px', opacity: 0.7 }}
              >
                <div className="h-4 bg-slate-200 rounded w-1/3 mb-4" />
                <div className="h-6 bg-slate-200 rounded w-2/3 mb-3" />
                <div className="h-4 bg-slate-100 rounded w-1/2 mb-4" />
                <div className="h-8 bg-slate-100 rounded w-full mt-4" />
              </div>
            ))}
          </div>
        ) : isError && displayedVehicles.length === 0 ? (
          /* Error State */
          <div className="py-12 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-3">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">
              Unable to load vehicles from server
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
              {error instanceof Error ? error.message : 'A network error occurred while querying the vehicle server.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        ) : displayedVehicles.length > 0 ? (
          /* Cards View */
          <div className={`fleet-cards-grid ${isFetching ? 'opacity-85 transition-opacity' : ''}`}>
            {displayedVehicles.map((vehicle) => {
              const CategoryIcon = getCategoryIcon(vehicle.vehicleType);
              return (
                <div key={vehicle.id} className="fleet-vehicle-card">
                  {/* Top Row: Category Pill & Status Badge */}
                  <div className="fleet-vcard-header">
                    <div className="fleet-vcard-category">
                      <CategoryIcon size={13} className="text-[#3B50F0] shrink-0" />
                      <span>{getCategoryLabel(vehicle.vehicleType)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(vehicle)}
                      disabled={togglingVehicleId === vehicle.id}
                      className="cursor-pointer transition hover:opacity-80 active:scale-95 focus:outline-hidden disabled:opacity-60"
                      title={`Click to mark as ${vehicle.status === 'available' ? 'unavailable' : 'available'}`}
                      aria-label={`Toggle dispatch status for ${vehicle.makeAndModel}`}
                    >
                      {togglingVehicleId === vehicle.id ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <Loader2 size={12} className="animate-spin text-[#3B50F0]" />
                          Updating...
                        </span>
                      ) : (
                        getStatusBadge(vehicle.status)
                      )}
                    </button>
                  </div>

                  {/* Body: Vehicle Make/Model, HSRP Plate */}
                  <div className="fleet-vcard-body">
                    <h3 className="fleet-vcard-title" title={vehicle.makeAndModel}>
                      {vehicle.makeAndModel}
                    </h3>

                    <div className="fleet-vcard-plate-row">
                      {/* Realistic Indian HSRP License Plate Badge */}
                      <div className="hsrp-plate" title="High Security Registration Plate (HSRP)">
                        <div className="hsrp-plate-strip">
                          <span>IND</span>
                        </div>
                        <span className="hsrp-plate-number">{vehicle.registrationNumber}</span>
                      </div>
                    </div>
                  </div>

                  {/* Specs & Powertrain Chips */}
                  <div className="fleet-vcard-specs">
                    {getFuelBadge(vehicle.fuelType)}
                    <span className="fleet-spec-chip capitalize">
                      {vehicle.transmission}
                    </span>
                  </div>

                  {/* Footer: Date Added & Action Buttons */}
                  <div className="fleet-vcard-footer">
                    <span className="fleet-vcard-meta text-slate-400 font-medium">
                      {vehicle.addedAt ? `Added ${vehicle.addedAt}` : ''}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(vehicle)}
                        className="fleet-action-btn hover:text-indigo-600 hover:bg-indigo-50"
                        title="Edit vehicle details"
                        aria-label={`Edit ${vehicle.makeAndModel}`}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setVehicleToDelete(vehicle)}
                        className="fleet-action-btn hover:text-rose-600 hover:bg-rose-50"
                        title="Delete vehicle from fleet"
                        aria-label={`Delete ${vehicle.makeAndModel}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="fleet-empty-state">
            <div className="fleet-empty-icon-wrap" aria-hidden="true">
              {hasActiveFilters ? <Search size={22} strokeWidth={2.2} /> : <CarFront size={22} strokeWidth={2.2} />}
            </div>
            <h3 className="fleet-empty-title">
              {hasActiveFilters ? (
                searchQuery.trim() ? (
                  <>No vehicles found for &ldquo;<span className="text-indigo-600">{searchQuery.trim()}</span>&rdquo;</>
                ) : (
                  'No vehicles match your active filters'
                )
              ) : (
                'No corporate vehicles registered'
              )}
            </h3>
            <p className="fleet-empty-desc">
              {hasActiveFilters
                ? 'Try checking for spelling errors, clearing specific filter tags above, or reset your search criteria.'
                : 'Register company-owned or leased vehicles to unlock automated chauffeur matching and instant corporate dispatch.'}
            </p>
            <div className="fleet-empty-actions">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="fleet-empty-clear-btn"
                  title="Clear all active search and filter criteria"
                  aria-label="Clear all active search and filter criteria"
                >
                  <RotateCcw size={13.5} />
                  <span>Clear All Filters</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="fleet-add-btn"
                  aria-label="Add Your First Corporate Vehicle"
                >
                  <span className="fleet-add-btn-icon" aria-hidden="true">
                    <Plus size={15} strokeWidth={2.8} />
                  </span>
                  <span>Add First Vehicle</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Server-Driven Pagination Controls */}
        {totalMatching > 0 && (
          <Pagination
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={totalMatching}
            pageSize={pageSize}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={[6, 12, 24]}
            itemLabel="vehicles"
          />
        )}
      </div>

      {/* Add / Edit Vehicle Modal */}
      <AddVehicleModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleModalSave}
        editingVehicle={editingVehicle}
        existingVehicles={displayedVehicles}
      />

      {/* Delete Vehicle Confirmation Modal */}
      <DeleteVehicleModal
        isOpen={Boolean(vehicleToDelete)}
        vehicle={vehicleToDelete}
        onClose={() => {
          if (!isDeletingVehicle) setVehicleToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeletingVehicle}
      />

      {/* Right Slide-Over Filter Drawer */}
      <VehicleFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filters}
        onApplyFilters={handleApplyFilters}
        onResetFilters={resetFilters}
        totalFilteredCount={totalMatching}
      />
    </div>
  );
};

export default FleetManagementSection;
