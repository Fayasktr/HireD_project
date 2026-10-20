import React, { useState } from 'react';
import {
  X,
  CarFront,
  Car,
  Check,
  AlertCircle,
  Zap,
  Fuel,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  CompanyVehicle,
  VehicleCategory,
  VehicleTransmission,
  VehicleFuelType,
} from './fleetTypes';

export interface AddVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vehicle: CompanyVehicle) => void;
  editingVehicle?: CompanyVehicle | null;
}

interface CategoryConfigItem {
  defaultSeats: number;
  title: string;
  subtitle: string;
  isCommon?: boolean;
  icon: React.ComponentType<{ size?: number; className?: string; color?: string }>;
}

const CATEGORY_CONFIG: Record<VehicleCategory, CategoryConfigItem> = {
  sedan: {
    defaultSeats: 4,
    title: 'Executive Sedan',
    subtitle: 'Honda City, Dzire, Verna, Camry, Ciaz',
    icon: CarFront,
  },
  suv: {
    defaultSeats: 7,
    title: 'SUV / MUV',
    subtitle: 'Innova Crysta / Hycross, Fortuner, XUV700, Creta',
    isCommon: true,
    icon: Car,
  },
  luxury: {
    defaultSeats: 4,
    title: 'Luxury / Premium',
    subtitle: 'Mercedes E/C-Class, BMW 3/5 Series, Audi A4/A6',
    icon: Sparkles,
  },
  hatchback: {
    defaultSeats: 4,
    title: 'Hatchback / Compact',
    subtitle: 'Swift, Baleno, i20, Tiago, Altroz',
    icon: CarFront,
  },
  van: {
    defaultSeats: 12,
    title: 'Commercial Van / Shuttle',
    subtitle: 'Force Urbania, Traveller 12-16S, Toyota HiAce',
    icon: Users,
  },
  mpv: {
    defaultSeats: 7,
    title: 'SUV / MUV',
    subtitle: 'Innova Crysta / Hycross, Fortuner, XUV700, Creta',
    icon: Car,
  },
};

const DISPLAY_CATEGORIES: VehicleCategory[] = [
  'sedan',
  'suv',
  'luxury',
  'hatchback',
  'van',
];

interface VehicleFormContentProps {
  editingVehicle?: CompanyVehicle | null;
  onClose: () => void;
  onSave: (vehicle: CompanyVehicle) => void;
}

const VehicleFormContent: React.FC<VehicleFormContentProps> = ({
  editingVehicle,
  onClose,
  onSave,
}) => {
  const [registrationNumber, setRegistrationNumber] = useState(
    editingVehicle?.registrationNumber || ''
  );
  const [makeAndModel, setMakeAndModel] = useState(editingVehicle?.makeAndModel || '');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>(
    editingVehicle?.vehicleType === 'mpv' ? 'suv' : editingVehicle?.vehicleType || 'suv'
  );
  const [transmission, setTransmission] = useState<VehicleTransmission>(
    editingVehicle?.transmission || 'automatic'
  );
  const [fuelType, setFuelType] = useState<VehicleFuelType>(
    editingVehicle?.fuelType || 'diesel'
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-uppercase Indian vehicle registration numbers
  const handleRegChange = (val: string) => {
    const upper = val.toUpperCase().replace(/[^A-Z0-9-\s]/g, '');
    setRegistrationNumber(upper);
    if (errors.registrationNumber) {
      setErrors((prev) => ({ ...prev, registrationNumber: '' }));
    }
  };

  const handleCategorySelect = (cat: VehicleCategory) => {
    setVehicleType(cat);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // Indian license plate pattern (e.g. KA-01-MJ-4052 or DL 3C AB 1234)
    const plateRegex = /^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{4}$/;
    const cleanPlate = registrationNumber.trim();

    if (!cleanPlate) {
      errs.registrationNumber = 'Registration plate number is required';
    } else if (!plateRegex.test(cleanPlate)) {
      errs.registrationNumber = 'Invalid format (e.g. KA-01-MJ-4052)';
    }

    if (!makeAndModel.trim()) {
      errs.makeAndModel = 'Make & Model name is required';
    } else if (makeAndModel.trim().length < 3) {
      errs.makeAndModel = 'Make & Model must be at least 3 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);

    const vehicleData: CompanyVehicle = {
      id: editingVehicle ? editingVehicle.id : `veh-${Date.now()}`,
      registrationNumber: registrationNumber.trim(),
      makeAndModel: makeAndModel.trim(),
      vehicleType,
      transmission,
      fuelType,
      seatingCapacity: editingVehicle?.seatingCapacity || CATEGORY_CONFIG[vehicleType]?.defaultSeats || 4,
      status: editingVehicle?.status || 'available',
      addedAt: editingVehicle?.addedAt || new Date().toISOString().split('T')[0],
      notes: editingVehicle?.notes,
    };

    setTimeout(() => {
      onSave(vehicleData);
      setIsSubmitting(false);
      onClose();
    }, 150);
  };

  return (
    <div className="fleet-modal-dialog">
      {/* 1. Modal Header */}
      <div className="fleet-modal-header">
        <div className="fleet-modal-header-left">
          <div className="fleet-modal-header-icon">
            <CarFront size={20} />
          </div>
          <div>
            <h2 id="vehicle-modal-title" className="fleet-modal-title">
              {editingVehicle ? 'Edit Vehicle Specifications' : 'Register Corporate Vehicle'}
            </h2>
            <p className="fleet-modal-subtitle">
              {editingVehicle
                ? 'Update company vehicle details and dispatch readiness'
                : 'Add a vehicle to your corporate chauffeur dispatch roster'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="fleet-modal-close-btn"
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>

      {/* 2. Modal Form Body */}
      <form onSubmit={handleSubmit} className="fleet-modal-body">
        {/* Row 1: Vehicle Category / Body Type */}
        <div className="fleet-form-group">
          <div className="fleet-category-header-row">
            <span className="fleet-category-header-title">
              SELECT VEHICLE CATEGORY / BODY TYPE
            </span>
            <span className="fleet-category-header-helper">
              Determines driver license class &amp; handling skill
            </span>
          </div>

          <div className="fleet-category-grid">
            {DISPLAY_CATEGORIES.map((cat) => {
              const config = CATEGORY_CONFIG[cat];
              const isSelected = vehicleType === cat || (cat === 'suv' && vehicleType === 'mpv');
              const IconComp = config.icon;

              return (
                <div
                  key={cat}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleCategorySelect(cat)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCategorySelect(cat);
                    }
                  }}
                  className={`fleet-category-card ${isSelected ? 'active' : ''}`}
                >
                  {config.isCommon && (
                    <div className="fleet-common-badge">
                      COMMON FLEET
                    </div>
                  )}

                  <div className="fleet-category-top-row">
                    <div className="fleet-category-icon-box">
                      <IconComp size={16} />
                    </div>

                    <div className="fleet-category-radio">
                      {isSelected && <Check size={11} strokeWidth={3} />}
                    </div>
                  </div>

                  <div className="fleet-category-card-name">
                    {config.title}
                  </div>
                  <div className="fleet-category-card-desc">
                    {config.subtitle}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Row 2: Make & Model + Registration Plate */}
        <div className="fleet-form-row">
          {/* Make & Model */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Make &amp; Model</span>
              <span className="fleet-label-req">*</span>
            </label>
            <input
              type="text"
              value={makeAndModel}
              onChange={(e) => {
                setMakeAndModel(e.target.value);
                if (errors.makeAndModel) {
                  setErrors((prev) => ({ ...prev, makeAndModel: '' }));
                }
              }}
              placeholder="e.g. Toyota Innova Crysta / Fortuner"
              className={`fleet-input ${errors.makeAndModel ? 'has-error' : ''}`}
            />
            {errors.makeAndModel && (
              <span className="fleet-input-error-msg">
                <AlertCircle size={12} /> {errors.makeAndModel}
              </span>
            )}
          </div>

          {/* Registration Plate */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Registration Number</span>
              <span className="fleet-label-req">*</span>
            </label>
            <input
              type="text"
              value={registrationNumber}
              onChange={(e) => handleRegChange(e.target.value)}
              placeholder="e.g. KA-01-MJ-4052"
              className={`fleet-input ${errors.registrationNumber ? 'has-error' : ''}`}
              style={{ fontFamily: 'monospace', fontWeight: 700, letterSpacing: '0.05em' }}
            />
            {errors.registrationNumber ? (
              <span className="fleet-input-error-msg">
                <AlertCircle size={12} /> {errors.registrationNumber}
              </span>
            ) : (
              /* Authentic Indian HSRP Preview */
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                <span style={{ fontSize: '11px', color: '#64748B' }}>Plate Preview:</span>
                <div className="hsrp-plate">
                  <div className="hsrp-plate-strip">
                    <span>IND</span>
                  </div>
                  <span className="hsrp-plate-number">
                    {registrationNumber || 'KA-XX-XX-XXXX'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Transmission & Powertrain */}
        <div className="fleet-form-row">
          {/* Transmission */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Transmission</span>
              <span className="fleet-label-req">*</span>
            </label>
            <div className="fleet-segmented-control">
              {(['automatic', 'manual'] as VehicleTransmission[]).map((trans) => {
                const isSelected = transmission === trans;
                return (
                  <button
                    key={trans}
                    type="button"
                    onClick={() => setTransmission(trans)}
                    className={`fleet-segment-btn ${isSelected ? 'active' : ''}`}
                  >
                    {isSelected && <Check size={13} />}
                    <span style={{ textTransform: 'capitalize' }}>{trans}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Powertrain & Fuel Type */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Powertrain &amp; Fuel Type</span>
              <span className="fleet-label-req">*</span>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              {(
                [
                  { type: 'diesel', label: 'Diesel', icon: Fuel },
                  { type: 'petrol', label: 'Petrol', icon: Fuel },
                  { type: 'electric', label: 'EV', icon: Zap },
                  { type: 'cng', label: 'CNG', icon: Zap },
                ] as const
              ).map((f) => {
                const IconComponent = f.icon;
                const isSelected = fuelType === f.type;
                return (
                  <button
                    key={f.type}
                    type="button"
                    onClick={() => setFuelType(f.type)}
                    className={`fleet-fuel-btn ${isSelected ? 'active' : ''}`}
                    style={{ height: '40px', padding: '0 4px', fontSize: '11px' }}
                  >
                    <IconComponent size={13} />
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </form>

      {/* 3. Modal Actions Footer */}
      <div className="fleet-modal-footer">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="fleet-btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="fleet-btn-primary"
        >
          {isSubmitting ? (
            <span>Saving Vehicle...</span>
          ) : (
            <>
              <Check size={15} />
              <span>{editingVehicle ? 'Update Vehicle' : 'Register Vehicle'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export const AddVehicleModal: React.FC<AddVehicleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingVehicle,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fleet-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <VehicleFormContent
        key={editingVehicle?.id || 'new-vehicle'}
        editingVehicle={editingVehicle}
        onClose={onClose}
        onSave={onSave}
      />
    </div>
  );
};

export default AddVehicleModal;
