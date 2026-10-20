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
  ShieldCheck,
  Zap,
  Fuel,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  X,
  Check,
  LayoutGrid,
  List,
} from 'lucide-react';
import type {
  CompanyVehicle,
  VehicleCategory,
  VehicleFuelType,
  VehicleStatus,
  VehicleTransmission,
} from './fleetTypes';
import { AddVehicleModal } from './AddVehicleModal';

export interface FleetManagementSectionProps {
  vehicles: CompanyVehicle[];
  onAddVehicle: (vehicle: CompanyVehicle) => void;
  onEditVehicle: (vehicle: CompanyVehicle) => void;
  onDeleteVehicle: (vehicleId: string) => void;
}

export const FleetManagementSection: React.FC<FleetManagementSectionProps> = ({
  vehicles,
  onAddVehicle,
  onEditVehicle,
  onDeleteVehicle,
}) => {
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CompanyVehicle | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [fuelFilter, setFuelFilter] = useState<'all' | VehicleFuelType>('all');
  const [transmissionFilter, setTransmissionFilter] = useState<'all' | VehicleTransmission>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // KPI Computations
  const stats = useMemo(() => {
    const total = vehicles.length;
    const available = vehicles.filter((v) => v.status === 'available').length;
    const onTrip = vehicles.filter((v) => v.status === 'on_trip').length;
    const maintenance = vehicles.filter((v) => v.status === 'maintenance').length;
    const evCount = vehicles.filter((v) => v.fuelType === 'electric').length;

    return { total, available, onTrip, maintenance, evCount };
  }, [vehicles]);

  // Filtered List
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        v.registrationNumber.toLowerCase().includes(q) ||
        v.makeAndModel.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'all' || v.status === statusFilter;
      const matchesFuel = fuelFilter === 'all' || v.fuelType === fuelFilter;
      const matchesTransmission = transmissionFilter === 'all' || v.transmission === transmissionFilter;
      const matchesCategory = categoryFilter === 'all' || v.vehicleType === categoryFilter;

      return matchesSearch && matchesStatus && matchesFuel && matchesTransmission && matchesCategory;
    });
  }, [vehicles, searchQuery, statusFilter, fuelFilter, transmissionFilter, categoryFilter]);

  const hasActiveFilters =
    searchQuery !== '' ||
    statusFilter !== 'all' ||
    fuelFilter !== 'all' ||
    transmissionFilter !== 'all' ||
    categoryFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setFuelFilter('all');
    setTransmissionFilter('all');
    setCategoryFilter('all');
  };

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
      case 'maintenance':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle size={12} className="text-amber-500" />
            Maintenance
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
              <span className="fleet-header-badge">{stats.total} Vehicles</span>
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

      {/* 2. Fleet KPI Summary Cards (Using exact dashboard.css tokens) */}
      <section className="kpi-cards-grid" aria-label="Fleet Key Performance Indicators">
        {/* Total Fleet */}
        <div className="kpi-card">
          <div>
            <div className="kpi-top-row">
              <div className="kpi-icon-container bg-indigo-50 text-[#3B50F0]">
                <CarFront size={18} />
              </div>
              <span className="kpi-highlight-tag text-indigo-600">All Units</span>
            </div>
            <div className="kpi-title">Total Fleet</div>
            <div className="kpi-metric-row">
              <span className="kpi-big-value">{stats.total}</span>
              <span className="text-[11px] text-slate-500 font-medium">Registered</span>
            </div>
            <p className="kpi-desc text-slate-500">Corporate vehicles on roster</p>
          </div>
          <div className="kpi-footer-row">
            <span className="flex items-center gap-1 text-indigo-600 font-semibold">
              <Sparkles size={11} /> {stats.evCount} Eco-tier EV units
            </span>
          </div>
        </div>

        {/* Available Now */}
        <div className="kpi-card">
          <div>
            <div className="kpi-top-row">
              <div className="kpi-icon-container bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={18} />
              </div>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Ready</span>
              </div>
            </div>
            <div className="kpi-title">Available Now</div>
            <div className="kpi-metric-row">
              <span className="kpi-big-value text-emerald-600">{stats.available}</span>
              <span className="kpi-highlight-tag text-emerald-600">Dispatch Ready</span>
            </div>
            <p className="kpi-desc text-slate-500">Idle in hub or company bays</p>
          </div>
          <div className="kpi-footer-row text-emerald-700">
            <span>Instant chauffeur matching active</span>
          </div>
        </div>

        {/* On Active Trips */}
        <div className="kpi-card">
          <div>
            <div className="kpi-top-row">
              <div className="kpi-icon-container bg-blue-50 text-blue-600">
                <Clock size={18} />
              </div>
              <span className="kpi-highlight-tag text-blue-600">In Transit</span>
            </div>
            <div className="kpi-title">On Active Trips</div>
            <div className="kpi-metric-row">
              <span className="kpi-big-value text-blue-600">{stats.onTrip}</span>
              <span className="kpi-highlight-tag text-blue-600">En Route</span>
            </div>
            <p className="kpi-desc text-slate-500">Actively carrying passengers</p>
          </div>
          <div className="kpi-footer-row text-blue-700">
            <span>Live telemetry &amp; GPS tracked</span>
          </div>
        </div>

        {/* Under Maintenance */}
        <div className="kpi-card">
          <div>
            <div className="kpi-top-row">
              <div className="kpi-icon-container bg-amber-50 text-amber-600">
                <AlertTriangle size={18} />
              </div>
              <span className="kpi-highlight-tag text-amber-600">Service</span>
            </div>
            <div className="kpi-title">Maintenance</div>
            <div className="kpi-metric-row">
              <span className="kpi-big-value text-amber-600">{stats.maintenance}</span>
              <span className="kpi-highlight-tag text-amber-600">Inspection</span>
            </div>
            <p className="kpi-desc text-slate-500">Scheduled checks &amp; repair</p>
          </div>
          <div className="kpi-footer-row text-amber-700">
            <span>Tier-1 safety SLA compliance</span>
          </div>
        </div>
      </section>

      {/* 3. Unified Fleet Card (Integrated Toolbar & Table) */}
      <div className="fleet-card">
        {/* Search & Filter Toolbar */}
        <div className="fleet-toolbar">
          {/* Search Box */}
          <div className="fleet-search-box">
            <Search size={15} className="absolute left-3 top-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by registration plate, make, or model..."
              className="fleet-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-1"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Dropdowns Stack */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="fleet-filter-select"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available (Ready)</option>
              <option value="on_trip">On Active Trip</option>
              <option value="maintenance">In Maintenance</option>
            </select>

            {/* Fuel Filter */}
            <select
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value as any)}
              className="fleet-filter-select"
            >
              <option value="all">All Fuel Types</option>
              <option value="electric">Electric (EV)</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="cng">CNG Green</option>
            </select>

            {/* Transmission Filter */}
            <select
              value={transmissionFilter}
              onChange={(e) => setTransmissionFilter(e.target.value as any)}
              className="fleet-filter-select"
            >
              <option value="all">All Transmissions</option>
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="fleet-filter-select"
            >
              <option value="all">All Categories</option>
              <option value="sedan">Executive Sedan</option>
              <option value="suv">SUV / MUV</option>
              <option value="luxury">Luxury / Premium</option>
              <option value="hatchback">Hatchback / Compact</option>
              <option value="van">Commercial Van / Shuttle</option>
            </select>

            {/* Reset Filter Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-[38px] px-3 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title="Reset all filters"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}

            {/* View Mode Toggle */}
            <div className="fleet-view-toggle ml-auto">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`fleet-view-toggle-btn ${viewMode === 'cards' ? 'active' : ''}`}
                title="Cards view"
                aria-label="Cards view"
              >
                <LayoutGrid size={14} />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`fleet-view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
                title="Table view"
                aria-label="Table view"
              >
                <List size={14} />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Vehicles Display (Cards Grid or Data Table) */}
        {filteredVehicles.length > 0 ? (
          viewMode === 'cards' ? (
            /* Cards View */
            <div className="fleet-cards-grid">
              {filteredVehicles.map((vehicle) => {
                const CategoryIcon = getCategoryIcon(vehicle.vehicleType);
                return (
                  <div key={vehicle.id} className="fleet-vehicle-card">
                    {/* Top Row: Category Pill & Status Badge */}
                    <div className="fleet-vcard-header">
                      <div className="fleet-vcard-category">
                        <CategoryIcon size={13} className="text-[#3B50F0] shrink-0" />
                        <span>{getCategoryLabel(vehicle.vehicleType)}</span>
                      </div>
                      {getStatusBadge(vehicle.status)}
                    </div>

                    {/* Body: Vehicle Make/Model, HSRP Plate & Notes */}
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

                    {/* Footer: Status Note & Action Buttons */}
                    <div className="fleet-vcard-footer">
                      <span className="fleet-vcard-meta">
                        {vehicle.status === 'available' ? (
                          <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-emerald-600" />
                            Ready for dispatch
                          </span>
                        ) : vehicle.status === 'on_trip' ? (
                          <span className="text-blue-700 font-semibold flex items-center gap-1">
                            <Clock size={12} className="text-blue-600" />
                            Active on trip
                          </span>
                        ) : (
                          <span className="text-amber-800 font-semibold flex items-center gap-1">
                            <AlertTriangle size={12} className="text-amber-600" />
                            Under inspection
                          </span>
                        )}
                      </span>

                      {deleteConfirmId === vehicle.id ? (
                        <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg p-1">
                          <span className="text-[10.5px] font-bold text-rose-700 px-1">Delete?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteVehicle(vehicle.id);
                              setDeleteConfirmId(null);
                            }}
                            className="p-1 rounded bg-rose-600 text-white hover:bg-rose-700 transition"
                            title="Confirm delete"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="p-1 rounded text-slate-600 hover:bg-slate-200 transition"
                            title="Cancel"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(vehicle)}
                            className="fleet-action-btn hover:text-indigo-600 hover:bg-indigo-50"
                            title="Edit vehicle details"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(vehicle.id)}
                            className="fleet-action-btn hover:text-rose-600 hover:bg-rose-50"
                            title="Remove vehicle from fleet"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Table View */
            <div className="overflow-x-auto">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th className="min-w-[240px]">Vehicle &amp; Registration</th>
                    <th className="w-40">Category</th>
                    <th className="min-w-[180px]">Powertrain &amp; Specs</th>
                    <th className="w-32 text-center">Status</th>
                    <th className="w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVehicles.map((vehicle) => (
                    <tr key={vehicle.id}>
                      {/* Vehicle Make/Model & HSRP License Plate */}
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200">
                            <CarFront size={18} className="text-slate-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-xs truncate">
                              {vehicle.makeAndModel}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              {/* Realistic Indian HSRP License Plate Badge */}
                              <div className="hsrp-plate" title="High Security Registration Plate (HSRP)">
                                <div className="hsrp-plate-strip">
                                  <span>IND</span>
                                </div>
                                <span className="hsrp-plate-number">{vehicle.registrationNumber}</span>
                              </div>

                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td>
                        <span className="font-semibold text-slate-800 text-xs">
                          {getCategoryLabel(vehicle.vehicleType)}
                        </span>
                      </td>

                      {/* Transmission & Fuel */}
                      <td>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {getFuelBadge(vehicle.fuelType)}
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 capitalize">
                            {vehicle.transmission}
                          </span>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="text-center">
                        {getStatusBadge(vehicle.status)}
                      </td>

                      {/* Action Buttons */}
                      <td className="text-right">
                        {deleteConfirmId === vehicle.id ? (
                          <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg p-1">
                            <span className="text-[10.5px] font-bold text-rose-700 px-1">Delete?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteVehicle(vehicle.id);
                                setDeleteConfirmId(null);
                              }}
                              className="p-1 rounded bg-rose-600 text-white hover:bg-rose-700 transition"
                              title="Confirm delete"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="p-1 rounded text-slate-600 hover:bg-slate-200 transition"
                              title="Cancel"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(vehicle)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                              title="Edit vehicle details"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(vehicle.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              title="Remove vehicle from fleet"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* Empty State */
          <div className="py-12 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
              <CarFront size={24} />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">
              {hasActiveFilters ? 'No vehicles match your active filters' : 'No corporate vehicles registered'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
              {hasActiveFilters
                ? 'Try adjusting your search criteria, fuel type, or dispatch status.'
                : 'Register your company fleet vehicles to enable automated chauffeur matching.'}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition cursor-pointer"
              >
                Clear All Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="fleet-add-btn fleet-add-btn--center"
                aria-label="Add Your First Corporate Vehicle"
              >
                <span className="fleet-add-btn-icon" aria-hidden="true">
                  <Plus size={15} strokeWidth={2.8} />
                </span>
                <span>Add Your First Vehicle</span>
              </button>
            )}
          </div>
        )}

        {/* Table Footer Summary */}
        <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-[11.5px]">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>All vehicles verified for commercial chauffeur transit</span>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Showing {filteredVehicles.length} of {vehicles.length} units
          </span>
        </div>
      </div>

      {/* Add / Edit Vehicle Modal */}
      <AddVehicleModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleModalSave}
        editingVehicle={editingVehicle}
        existingVehicles={vehicles}
      />
    </div>
  );
};

export default FleetManagementSection;
