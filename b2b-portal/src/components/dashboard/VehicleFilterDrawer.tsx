import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  RotateCcw,
  SlidersHorizontal,
  Fuel,
  Zap,
  Car,
  Truck,
  Van,
  Bus,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type {
  VehicleCategory,
  VehicleFuelType,
  VehicleStatus,
  VehicleTransmission,
} from './fleetTypes';
import { VEHICLE_STATUS } from '../../constants/vehicleConstants';

export interface FleetFilters {
  status: 'all' | VehicleStatus;
  category: 'all' | VehicleCategory;
  fuelType: 'all' | VehicleFuelType;
  transmission: 'all' | VehicleTransmission;
}

export interface VehicleFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FleetFilters;
  onApplyFilters: (newFilters: FleetFilters) => void;
  onResetFilters: () => void;
  totalFilteredCount?: number;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
}

export const VehicleFilterDrawer: React.FC<VehicleFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
  totalFilteredCount,
  pageSize = 6,
  onPageSizeChange,
}) => {
  // Local draft state for filters inside drawer
  const [prevFilters, setPrevFilters] = useState<FleetFilters>(filters);
  const [draftFilters, setDraftFilters] = useState<FleetFilters>(filters);
  const [draftPageSize, setDraftPageSize] = useState<number>(pageSize);

  // Synchronize draft state when applied filters prop changes
  if (filters !== prevFilters) {
    setPrevFilters(filters);
    setDraftFilters(filters);
  }

  useEffect(() => {
    setDraftPageSize(pageSize);
  }, [pageSize]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const countActiveDrafts = (): number => {
    let count = 0;
    if (draftFilters.status !== 'all') count++;
    if (draftFilters.category !== 'all') count++;
    if (draftFilters.fuelType !== 'all') count++;
    if (draftFilters.transmission !== 'all') count++;
    return count;
  };

  const handleApply = () => {
    onApplyFilters(draftFilters);
    onPageSizeChange?.(draftPageSize);
    onClose();
  };

  const handleReset = () => {
    const cleared: FleetFilters = {
      status: 'all',
      category: 'all',
      fuelType: 'all',
      transmission: 'all',
    };
    setDraftFilters(cleared);
    setDraftPageSize(6);
    onResetFilters();
  };

  const activeCount = countActiveDrafts();

  return (
    <div
      className="fleet-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fleet-drawer-panel">
        {/* 1. Header */}
        <div className="fleet-drawer-header">
          <div className="fleet-drawer-header-left">
            <div className="fleet-drawer-header-icon">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="filter-drawer-title" className="fleet-drawer-title">
                  Filter Fleet Vehicles
                </h2>
                {activeCount > 0 && (
                  <span className="fleet-drawer-badge">
                    {activeCount} active
                  </span>
                )}
              </div>
              <p className="fleet-drawer-subtitle">
                Refine corporate vehicles by status, body type, fuel, and transmission
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fleet-modal-close-btn"
            aria-label="Close filter drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 2. Scrollable Filter Controls */}
        <div className="fleet-drawer-body">
          {/* Status Filter Section */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Operational Status</span>
              {draftFilters.status !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, status: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="fleet-filter-options-grid grid-cols-3">
              {[
                { value: 'all', label: 'All Statuses' },
                { value: VEHICLE_STATUS.AVAILABLE, label: 'Available', icon: CheckCircle2, dotColor: '#10B981' },
                { value: VEHICLE_STATUS.ON_TRIP, label: 'On Trip', icon: Clock, iconColor: '#3B82F6' },
              ].map((opt) => {
                const isSelected = draftFilters.status === opt.value;
                const IconComp = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        status: opt.value as 'all' | VehicleStatus,
                      }))
                    }
                    className={`fleet-filter-tile ${isSelected ? 'active' : ''}`}
                  >
                    <div className="flex items-center gap-1.5">
                      {opt.dotColor && (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}
                      {IconComp && (
                        <IconComp size={13} style={{ color: opt.iconColor }} />
                      )}
                      <span>{opt.label}</span>
                    </div>
                    {isSelected && <Check size={13} className="text-[#6F2794]" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vehicle Category / Body Type Section */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Vehicle Category / Body Type</span>
              {draftFilters.category !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, category: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="fleet-filter-options-grid grid-cols-2">
              {[
                { value: 'all', label: 'All Categories' },
                { value: 'car', label: 'Car', icon: Car },
                { value: 'pickup', label: 'Pickup', icon: Truck },
                { value: 'van', label: 'Van', icon: Van },
                { value: 'traveller', label: 'Traveller', icon: Bus },
              ].map((opt) => {
                const isSelected = draftFilters.category === opt.value;
                const IconComp = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        category: opt.value as 'all' | VehicleCategory,
                      }))
                    }
                    className={`fleet-filter-tile ${isSelected ? 'active' : ''}`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {IconComp && <IconComp size={14} className="text-slate-500 shrink-0" />}
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isSelected && <Check size={13} className="text-[#6F2794] shrink-0" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Powertrain & Fuel Type Section */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Powertrain &amp; Fuel Type</span>
              {draftFilters.fuelType !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, fuelType: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="fleet-filter-options-grid grid-cols-2">
              {[
                { value: 'all', label: 'All Fuels' },
                { value: 'electric', label: 'Electric (EV)', icon: Zap, iconColor: '#059669' },
                { value: 'petrol', label: 'Petrol', icon: Fuel, iconColor: '#D97706' },
                { value: 'diesel', label: 'Diesel', icon: Fuel, iconColor: '#B45309' },
                { value: 'cng', label: 'CNG Green', icon: Zap, iconColor: '#10B981' },
              ].map((opt) => {
                const isSelected = draftFilters.fuelType === opt.value;
                const IconComp = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        fuelType: opt.value as 'all' | VehicleFuelType,
                      }))
                    }
                    className={`fleet-filter-tile ${isSelected ? 'active' : ''}`}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      {IconComp && (
                        <IconComp size={13} style={{ color: opt.iconColor }} className="shrink-0" />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isSelected && <Check size={13} className="text-[#6F2794] shrink-0" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transmission Section */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Transmission</span>
              {draftFilters.transmission !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, transmission: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="fleet-filter-options-grid grid-cols-3">
              {[
                { value: 'all', label: 'All' },
                { value: 'automatic', label: 'Automatic' },
                { value: 'manual', label: 'Manual' },
              ].map((opt) => {
                const isSelected = draftFilters.transmission === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        transmission: opt.value as 'all' | VehicleTransmission,
                      }))
                    }
                    className={`fleet-filter-tile text-center justify-center ${isSelected ? 'active' : ''}`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check size={13} className="text-[#6F2794] ml-1" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 5: Vehicles Per Page (Pagination Density) */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Vehicles Per Page</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[6, 12, 24].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setDraftPageSize(size)}
                  className={`fleet-filter-tile justify-center ${
                    draftPageSize === size ? 'active' : ''
                  }`}
                >
                  <span>{size} per page</span>
                  {draftPageSize === size && (
                    <Check size={13} className="text-[#6F2794] ml-1" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Footer Actions */}
        <div className="fleet-drawer-footer">
          <button
            type="button"
            onClick={handleReset}
            className="fleet-drawer-reset-btn"
            title="Reset all filters to defaults"
          >
            <RotateCcw size={13} />
            <span>Reset All</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="fleet-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="fleet-btn-primary"
            >
              <Check size={15} />
              <span>
                Apply Filters
                {totalFilteredCount !== undefined ? ` (${totalFilteredCount})` : ''}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleFilterDrawer;
