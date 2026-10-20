import React from 'react';
import {
  Check,
  Car,
  Gauge,
  Sliders,
  Zap,
  Fuel,
} from 'lucide-react';
import {
  VEHICLE_CATEGORIES,
  type VehicleCategory,
  type TransmissionType,
  type FuelType,
} from './bookingTypes';
export interface VehicleTierSelectionSectionProps {
  // Vehicle Category / Body type
  selectedCategory: VehicleCategory;
  onSelectCategory: (category: VehicleCategory) => void;

  // Transmission (Gear vs Gearless)
  transmission: TransmissionType;
  onChangeTransmission: (transmission: TransmissionType) => void;

  // Powertrain / Fuel type
  fuelType: FuelType;
  onChangeFuelType: (fuel: FuelType) => void;

  // Backward compatibility props
  selectedTier?: VehicleCategory;
  onSelectTier?: (category: VehicleCategory) => void;
}

export const VehicleTierSelectionSection: React.FC<VehicleTierSelectionSectionProps> = ({
  selectedCategory,
  onSelectCategory,
  transmission,
  onChangeTransmission,
  fuelType,
  onChangeFuelType,
  selectedTier,
  onSelectTier,
}) => {
  // Support both selectedCategory and legacy selectedTier
  const activeCategory = selectedCategory || selectedTier || 'suv';
  const handleSelectCat = (cat: VehicleCategory) => {
    if (onSelectCategory) onSelectCategory(cat);
    if (onSelectTier) onSelectTier(cat);
  };

  return (
    <section className="booking-section-card" aria-labelledby="section-vehicle-tier-title">
      {/* Header */}
      <div className="booking-section-header">
        <div>
          <h2 id="section-vehicle-tier-title" className="booking-section-title">
            4. Company Vehicle Details &amp; Driver Allocation
          </h2>
          <p className="booking-section-hint mt-2">
            Specify your company vehicle specifications so our operations desk can allocate a vetted driver certified for your transmission and powertrain.
          </p>
        </div>
      </div>

      {/* Part 1: Vehicle Category Selection */}
      <div className="booking-section-body">
        <div className="form-field-header">
          <label className="form-field-label">
            <span>SELECT VEHICLE CATEGORY / BODY TYPE</span>
          </label>
          <span className="text-[11.5px] text-slate-500 font-medium">
            Determines driver license class &amp; handling skill
          </span>
        </div>

        <div className="client-vehicle-grid" role="radiogroup" aria-label="Vehicle Category Selection">
          {VEHICLE_CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <div
                key={cat.id}
                role="radio"
                aria-checked={isSelected}
                tabIndex={0}
                onClick={() => handleSelectCat(cat.id)}
                onKeyDown={(e) => e.key === 'Enter' && handleSelectCat(cat.id)}
                className={`client-vehicle-card ${isSelected ? 'selected' : ''}`}
              >
                {cat.badge && (
                  <span className="client-vehicle-badge">{cat.badge}</span>
                )}

                <div className="client-vehicle-card-top">
                  <div className="client-vehicle-icon-wrap">
                    <Car size={18} />
                  </div>
                  <div className="client-vehicle-radio" aria-hidden="true">
                    {isSelected && <Check size={11} strokeWidth={3} />}
                  </div>
                </div>

                <div className="client-vehicle-card-body">
                  <h3 className="client-vehicle-name">{cat.name}</h3>
                  <p className="client-vehicle-examples" title={cat.popularExamples}>
                    {cat.popularExamples}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Part 2: Transmission Type (Automatic / Gearless vs Manual / Geared) */}
      <div className="vehicle-spec-subpanel">
        <div className="vehicle-spec-subpanel-header">
          <label className="vehicle-spec-subpanel-title">
            TRANSMISSION TYPE (GEAR SYSTEM)
          </label>
          <p className="vehicle-spec-subpanel-desc">
            Crucial for driver assignment: allocates a driver certified for manual gear shifting or automatic gearless drive.
          </p>
        </div>

        <div className="transmission-grid" role="radiogroup" aria-label="Transmission Type Selection">
          {/* Automatic / Gearless Card */}
          <div
            role="radio"
            aria-checked={transmission === 'automatic'}
            tabIndex={0}
            onClick={() => onChangeTransmission('automatic')}
            onKeyDown={(e) => e.key === 'Enter' && onChangeTransmission('automatic')}
            className={`transmission-card ${transmission === 'automatic' ? 'selected' : ''}`}
          >
            <div className="transmission-card-icon-wrap">
              <Gauge size={18} />
            </div>
            <div className="transmission-card-content">
              <span className="transmission-card-title">Automatic (Gearless)</span>
              <p className="transmission-card-desc">
                Automatic, AMT, CVT, or Electric drive selector. Driver skilled in two-pedal control.
              </p>
            </div>
            <div className="transmission-radio-indicator" aria-hidden="true">
              {transmission === 'automatic' && <Check size={11} strokeWidth={3} />}
            </div>
          </div>

          {/* Manual / With Gears Card */}
          <div
            role="radio"
            aria-checked={transmission === 'manual'}
            tabIndex={0}
            onClick={() => onChangeTransmission('manual')}
            onKeyDown={(e) => e.key === 'Enter' && onChangeTransmission('manual')}
            className={`transmission-card ${transmission === 'manual' ? 'selected' : ''}`}
          >
            <div className="transmission-card-icon-wrap">
              <Sliders size={18} />
            </div>
            <div className="transmission-card-content">
              <span className="transmission-card-title">Manual (With Gears)</span>
              <p className="transmission-card-desc">
                Standard manual gearbox with clutch pedal. Driver skilled in gear stick transitions.
              </p>
            </div>
            <div className="transmission-radio-indicator" aria-hidden="true">
              {transmission === 'manual' && <Check size={11} strokeWidth={3} />}
            </div>
          </div>
        </div>
      </div>

      {/* Part 3: Powertrain Type (Electric vs Non-Electric) */}
      <div className="vehicle-spec-subpanel">
        <div className="vehicle-spec-subpanel-header">
          <label className="vehicle-spec-subpanel-title">
            VEHICLE POWERTRAIN (ELECTRIC OR NON-ELECTRIC)
          </label>
          <p className="vehicle-spec-subpanel-desc">
            Crucial for driver assignment: allocates a driver certified for EV regenerative braking &amp; charging, or standard combustion fuel engines.
          </p>
        </div>

        <div className="transmission-grid" role="radiogroup" aria-label="Powertrain Selection">
          {/* Electric (EV) Card */}
          <div
            role="radio"
            aria-checked={fuelType === 'electric'}
            tabIndex={0}
            onClick={() => onChangeFuelType('electric')}
            onKeyDown={(e) => e.key === 'Enter' && onChangeFuelType('electric')}
            className={`transmission-card ${fuelType === 'electric' ? 'selected' : ''}`}
          >
            <div className="transmission-card-icon-wrap !text-emerald-600 !bg-emerald-50">
              <Zap size={18} />
            </div>
            <div className="transmission-card-content">
              <span className="transmission-card-title">Electric (EV)</span>
              <p className="transmission-card-desc">
                100% Battery Electric Vehicle. Driver trained in EV dynamics, charging, and regenerative braking.
              </p>
            </div>
            <div className="transmission-radio-indicator" aria-hidden="true">
              {fuelType === 'electric' && <Check size={11} strokeWidth={3} />}
            </div>
          </div>

          {/* Non-Electric (Fuel Engine) Card */}
          <div
            role="radio"
            aria-checked={fuelType !== 'electric'}
            tabIndex={0}
            onClick={() => onChangeFuelType('non-electric')}
            onKeyDown={(e) => e.key === 'Enter' && onChangeFuelType('non-electric')}
            className={`transmission-card ${fuelType !== 'electric' ? 'selected' : ''}`}
          >
            <div className="transmission-card-icon-wrap">
              <Fuel size={18} />
            </div>
            <div className="transmission-card-content">
              <span className="transmission-card-title">Non-Electric (Fuel Engine)</span>
              <p className="transmission-card-desc">
                Standard petrol, diesel, hybrid, or CNG engine with conventional fuel drivetrain.
              </p>
            </div>
            <div className="transmission-radio-indicator" aria-hidden="true">
              {fuelType !== 'electric' && <Check size={11} strokeWidth={3} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
