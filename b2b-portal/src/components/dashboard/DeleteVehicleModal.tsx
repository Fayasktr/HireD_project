import React, { useEffect } from 'react';
import {
  Trash2,
  X,
  CarFront,
  Car,
  Truck,
  Van,
  Bus,
  Sparkles,
  Zap,
  Fuel,
  Clock,
  AlertTriangle,
  Loader2,
  Calendar,
  ShieldAlert,
} from 'lucide-react';
import type { CompanyVehicle, VehicleCategory, VehicleFuelType, VehicleStatus } from './fleetTypes';
import { VEHICLE_STATUS } from '../../constants/vehicleConstants';

export interface DeleteVehicleModalProps {
  isOpen: boolean;
  vehicle: CompanyVehicle | null;
  onClose: () => void;
  onConfirm: (vehicle: CompanyVehicle) => void;
  isDeleting?: boolean;
}

const getCategoryLabel = (cat: VehicleCategory) => {
  switch (cat) {
    case 'car':
      return 'Car';
    case 'pickup':
      return 'Pickup';
    case 'van':
      return 'Van';
    case 'traveller':
      return 'Traveller';
    case 'sedan':
      return 'Executive Sedan';
    case 'suv':
      return 'SUV / MUV';
    case 'luxury':
      return 'Luxury / Premium';
    case 'hatchback':
      return 'Hatchback / Compact';
    default:
      return cat;
  }
};

const renderCategoryIcon = (cat: VehicleCategory) => {
  switch (cat) {
    case 'car':
      return <Car size={14} className="text-[#6F2794]" />;
    case 'pickup':
      return <Truck size={14} className="text-[#6F2794]" />;
    case 'van':
      return <Van size={14} className="text-[#6F2794]" />;
    case 'traveller':
      return <Bus size={14} className="text-[#6F2794]" />;
    case 'luxury':
      return <Sparkles size={14} className="text-amber-500" />;
    case 'suv':
      return <Car size={14} className="text-[#6F2794]" />;
    case 'sedan':
    case 'hatchback':
    default:
      return <CarFront size={14} className="text-[#6F2794]" />;
  }
};

const getFuelBadge = (fuel: VehicleFuelType) => {
  switch (fuel) {
    case 'electric':
      return (
        <span className="delete-vehicle-badge bg-emerald-50 text-emerald-700 border-emerald-200">
          <Zap size={10.5} className="text-emerald-600 shrink-0" />
          <span>Electric (EV)</span>
        </span>
      );
    case 'cng':
      return (
        <span className="delete-vehicle-badge bg-teal-50 text-teal-700 border-teal-200">
          <span>CNG</span>
        </span>
      );
    case 'diesel':
      return (
        <span className="delete-vehicle-badge bg-amber-50 text-amber-800 border-amber-200">
          <Fuel size={10.5} className="text-amber-600 shrink-0" />
          <span>Diesel</span>
        </span>
      );
    case 'petrol':
    default:
      return (
        <span className="delete-vehicle-badge bg-blue-50 text-blue-700 border-blue-200">
          <Fuel size={10.5} className="text-blue-600 shrink-0" />
          <span>Petrol</span>
        </span>
      );
  }
};

const getStatusBadge = (status: VehicleStatus) => {
  switch (status) {
    case VEHICLE_STATUS.AVAILABLE:
      return (
        <span className="delete-vehicle-status-badge bg-emerald-50 text-emerald-700 border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span>Available</span>
        </span>
      );
    case VEHICLE_STATUS.ON_TRIP:
      return (
        <span className="delete-vehicle-status-badge bg-blue-50 text-blue-700 border-blue-200">
          <Clock size={10.5} className="text-blue-600 shrink-0" />
          <span>On Trip</span>
        </span>
      );
    default:
      return null;
  }
};

const formatRegisteredDate = (dateStr?: string) => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(d);
    }
  } catch {}
  return dateStr;
};

export const DeleteVehicleModal: React.FC<DeleteVehicleModalProps> = ({
  isOpen,
  vehicle,
  onClose,
  onConfirm,
  isDeleting = false,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !vehicle) return null;

  const formattedDate = formatRegisteredDate(vehicle.addedAt);

  return (
    <div
      className="fleet-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-vehicle-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="delete-vehicle-modal-dialog">
        {/* 1. Header */}
        <div className="delete-vehicle-header">
          <div className="delete-vehicle-header-left">
            <div className="delete-vehicle-header-icon">
              <Trash2 size={15} strokeWidth={2} />
            </div>
            <div>
              <h2 id="delete-vehicle-modal-title" className="delete-vehicle-title">
                Delete Vehicle
              </h2>
              <p className="delete-vehicle-subtitle">
                Confirm removal from corporate fleet roster
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="delete-vehicle-close-btn"
            aria-label="Close dialog"
          >
            <X size={14} />
          </button>
        </div>

        {/* 2. Modal Body */}
        <div className="delete-vehicle-body">
          {/* Active Trip Warning (if on trip) */}
          {vehicle.status === VEHICLE_STATUS.ON_TRIP && (
            <div className="delete-vehicle-active-trip-box">
              <ShieldAlert size={13.5} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-950 text-xs">Active Journey in Progress</p>
                <p className="text-amber-800/90 text-[10.5px] mt-0.5 leading-normal">
                  This vehicle is currently dispatched. Deleting it will decouple real-time tracking for active trips.
                </p>
              </div>
            </div>
          )}

          {/* Vehicle Snapshot Details Card */}
          <div className="delete-vehicle-card">
            {/* Top row: Icon + Name & Category + Status */}
            <div className="delete-vehicle-card-top">
              <div className="delete-vehicle-info-group">
                <div className="delete-vehicle-category-icon">
                  {renderCategoryIcon(vehicle.vehicleType)}
                </div>
                <div className="min-w-0">
                  <h4 className="delete-vehicle-name" title={vehicle.makeAndModel}>
                    {vehicle.makeAndModel}
                  </h4>
                  <p className="delete-vehicle-category-label">
                    {getCategoryLabel(vehicle.vehicleType)}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {getStatusBadge(vehicle.status)}
              </div>
            </div>

            {/* License Plate Row */}
            <div className="delete-vehicle-plate-row">
              <div
                className="hsrp-plate shadow-xs"
                title="High Security Registration Plate (HSRP)"
              >
                <div className="hsrp-plate-strip">
                  <span>IND</span>
                </div>
                <span className="hsrp-plate-number">{vehicle.registrationNumber}</span>
              </div>

              {formattedDate && (
                <span className="delete-vehicle-meta-date">
                  <Calendar size={11} className="text-slate-400" />
                  <span>Added {formattedDate}</span>
                </span>
              )}
            </div>

            {/* Specs Row */}
            <div className="delete-vehicle-chips-row">
              {getFuelBadge(vehicle.fuelType)}

              <span className="delete-vehicle-badge bg-white text-slate-700 border-slate-200 capitalize">
                {vehicle.transmission}
              </span>
            </div>
          </div>

          {/* Destructive Caution Box */}
          <div className="delete-vehicle-warning-box">
            <AlertTriangle size={13.5} className="delete-vehicle-warning-icon" />
            <div className="delete-vehicle-warning-content">
              <p className="delete-vehicle-warning-title">
                This action is permanent and cannot be undone
              </p>
              <p className="delete-vehicle-warning-desc">
                Removing this vehicle unlinks it from corporate dispatch rosters. Future chauffeur booking requests cannot be assigned to this unit.
              </p>
            </div>
          </div>
        </div>

        {/* 3. Modal Actions Footer */}
        <div className="delete-vehicle-footer">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="delete-vehicle-btn-cancel"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => onConfirm(vehicle)}
            disabled={isDeleting}
            className="delete-vehicle-btn-delete"
          >
            {isDeleting ? (
              <>
                <Loader2 size={12.5} className="animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 size={12.5} />
                <span>Delete Vehicle</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteVehicleModal;
