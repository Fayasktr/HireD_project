import React, { useState, useMemo } from 'react';
import {
  CarFront,
  Plus,
  Search,
  RotateCcw,
  Edit2,
  Trash2,
  ShieldCheck,
  Zap,
  Fuel,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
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
        v.makeAndModel.toLowerCase().includes(q) ||
        (v.notes && v.notes.toLowerCase().includes(q));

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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Available
          </span>
        );
      case 'on_trip':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock size={12} className="text-blue-500" />
            On Trip
          </span>
        );
      case 'maintenance':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle size={12} className="text-amber-500" />
            Maintenance
          </span>
        );
      default:
        return null;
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

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. Header with Title & Add Vehicle CTA */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CarFront size={18} />
            </div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              Corporate Fleet Management
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
              {stats.total} Vehicles
            </span>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Register and manage company-owned and leased executive cars. Assigned vehicles appear
            automatically during one-click chauffeur dispatch.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="btn-primary-indigo px-4 py-2.5 text-xs flex items-center gap-2 shrink-0 self-start md:self-auto"
        >
          <Plus size={16} />
          <span>Add New Vehicle</span>
        </button>
      </div>

      {/* 2. Fleet KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Fleet */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold">Total Fleet</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CarFront size={14} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tracking-tight">{stats.total}</span>
            <span className="text-[11px] text-slate-500 font-medium">Registered units</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <Sparkles size={11} className="text-indigo-500" />
            <span>{stats.evCount} Eco-tier EV units</span>
          </p>
        </div>

        {/* Ready for Dispatch */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-xs font-semibold text-slate-600">Available Now</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={14} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 tracking-tight">
              {stats.available}
            </span>
            <span className="text-[11px] text-emerald-700/80 font-medium">Ready to assign</span>
          </div>
          <p className="text-[11px] text-emerald-600/80 mt-1 font-medium">
            Instant chauffeur matching active
          </p>
        </div>

        {/* On Active Trip */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-xs font-semibold text-slate-600">On Active Trips</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock size={14} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-600 tracking-tight">
              {stats.onTrip}
            </span>
            <span className="text-[11px] text-blue-700/80 font-medium">In transit</span>
          </div>
          <p className="text-[11px] text-blue-600/80 mt-1 font-medium">
            Live GPS telemetry active
          </p>
        </div>

        {/* Under Maintenance */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-xs font-semibold text-slate-600">Maintenance</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle size={14} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 tracking-tight">
              {stats.maintenance}
            </span>
            <span className="text-[11px] text-amber-700/80 font-medium">In service / repair</span>
          </div>
          <p className="text-[11px] text-amber-600/80 mt-1 font-medium">
            Inspection SLA verified
          </p>
        </div>
      </div>

      {/* 3. Search & Interactive Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by license plate (e.g. KA-01), make, or model..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-600 transition"
            />
          </div>

          {/* Filter Dropdowns Stack */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="on_trip">On Trip</option>
              <option value="maintenance">Maintenance</option>
            </select>

            {/* Fuel Filter */}
            <select
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="all">All Fuel Types</option>
              <option value="electric">Electric (EV)</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="cng">CNG</option>
            </select>

            {/* Transmission Filter */}
            <select
              value={transmissionFilter}
              onChange={(e) => setTransmissionFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="all">All Transmissions</option>
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="all">All Categories</option>
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="mpv">MPV</option>
              <option value="luxury">Luxury</option>
              <option value="hatchback">Hatchback</option>
            </select>

            {/* Reset Filter Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl flex items-center gap-1 transition"
                title="Reset all filters"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Vehicles Data Table / Responsive Grid */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {filteredVehicles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3 px-4">Vehicle &amp; Registration</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Powertrain &amp; Specs</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredVehicles.map((vehicle) => (
                  <tr
                    key={vehicle.id}
                    className="hover:bg-slate-50/60 transition-colors duration-150"
                  >
                    {/* Vehicle Make/Model & License Plate */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 font-bold">
                          <CarFront size={16} className="text-slate-600" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-xs">
                            {vehicle.makeAndModel}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[11px] font-bold bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded border border-slate-200">
                              {vehicle.registrationNumber}
                            </span>
                            {vehicle.notes && (
                              <span className="text-[10.5px] text-slate-400 truncate max-w-xs">
                                · {vehicle.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="capitalize font-semibold text-slate-800">
                        {vehicle.vehicleType}
                      </span>
                    </td>

                    {/* Transmission & Fuel */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {getFuelBadge(vehicle.fuelType)}
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 capitalize">
                          {vehicle.transmission}
                        </span>
                      </div>
                    </td>

                    {/* Seating Capacity */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 text-slate-600 font-semibold">
                        <Users size={13} className="text-slate-400" />
                        <span>{vehicle.seatingCapacity} Pax</span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      {getStatusBadge(vehicle.status)}
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(vehicle)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                          title="Edit vehicle details"
                        >
                          <Edit2 size={14} />
                        </button>

                        {deleteConfirmId === vehicle.id ? (
                          <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-lg border border-rose-200">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteVehicle(vehicle.id);
                                setDeleteConfirmId(null);
                              }}
                              className="px-2 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-1.5 py-0.5 text-slate-600 text-[10px] hover:text-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(vehicle.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete / Deactivate vehicle"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Empty Search or Zero Inventory State */
          <div className="py-12 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center mb-3">
              <CarFront size={28} />
            </div>
            {hasActiveFilters ? (
              <>
                <h4 className="text-sm font-bold text-slate-800 mb-1">
                  No vehicles match the selected criteria
                </h4>
                <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                  Try adjusting your search keywords, fuel types, or operational status filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>Clear All Filters</span>
                </button>
              </>
            ) : (
              <>
                <h4 className="text-sm font-bold text-slate-800 mb-1">
                  No company vehicles registered yet
                </h4>
                <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                  Add your company-owned or leased cars to enable instant chauffeur bookings and
                  dedicated fleet monitoring.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="btn-primary-indigo px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <Plus size={15} />
                  <span>Add Your First Vehicle</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Footer Audit Bar */}
        <div className="bg-slate-50/60 border-t border-slate-100 px-4 py-2.5 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>All vehicles verified for commercial chauffeur transit</span>
          </div>
          <span>Showing {filteredVehicles.length} of {vehicles.length} units</span>
        </div>
      </div>

      {/* Add / Edit Vehicle Modal */}
      <AddVehicleModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingVehicle(null);
        }}
        onSave={handleModalSave}
        editingVehicle={editingVehicle}
      />
    </div>
  );
};

export default FleetManagementSection;
