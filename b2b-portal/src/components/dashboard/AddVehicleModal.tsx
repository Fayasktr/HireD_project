import React, { useState } from 'react';
import {
  X,
  CarFront,
  Car,
  Truck,
  Van,
  Bus,
  Check,
  AlertCircle,
  Zap,
  Fuel,
  Sparkles,
  Users,
  Loader2,
} from 'lucide-react';
import {
  type CompanyVehicle,
  type VehicleCategory,
  type VehicleTransmission,
  type VehicleFuelType,
  formatVehicleRegistration,
  validateVehicleMakeAndModel,
  validateVehicleRegistration,
} from './fleetTypes';
import {
  addCompanyVehicleApi,
  updateCompanyVehicleApi,
  VehicleApiError,
  mapBackendVehicleToCompanyVehicle,
  type UpdateVehiclePayload,
} from '../../services/vehicleService';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '../ui';
import { QUERY_KEYS } from '../../config/queryKeys';
import { DASHBOARD_COUNTS_QUERY_KEY } from '../../hooks/useDashboardCounts';
import { HTTP_STATUS } from '../../constants/httpStatus';
import { PORTAL_MESSAGES } from '../../constants/messages';
import {
  INLINE_VEHICLE_CATEGORIES,
  INLINE_VEHICLE_FUEL_TYPES,
  VEHICLE_CATEGORIES,
  VEHICLE_TRANSMISSIONS,
} from '../../constants/vehicleConstants';

export interface AddVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vehicle: CompanyVehicle) => void;
  editingVehicle?: CompanyVehicle | null;
  existingVehicles?: CompanyVehicle[];
}

interface CategoryConfigItem {
  title: string;
  subtitle: string;
  isCommon?: boolean;
  icon: React.ComponentType<{ size?: number; className?: string; color?: string }>;
}

const CATEGORY_CONFIG: Record<VehicleCategory, CategoryConfigItem> = {
  car: {
    title: 'Car',
    subtitle: 'Sedan, Hatchback, SUV, Luxury',
    icon: Car,
  },
  pickup: {
    title: 'Pickup',
    subtitle: 'Pickup Truck, Utility',
    icon: Truck,
  },
  van: {
    title: 'Van',
    subtitle: 'Commercial Van, Cargo',
    icon: Van,
  },
  traveller: {
    title: 'Traveller',
    subtitle: 'Tempo Traveller, Minibus',
    icon: Bus,
  },
  sedan: {
    title: 'Executive Sedan',
    subtitle: 'Honda City, Dzire, Verna, Camry, Ciaz',
    icon: CarFront,
  },
  suv: {
    title: 'SUV / MUV',
    subtitle: 'Innova Crysta / Hycross, Fortuner, XUV700, Creta',
    isCommon: true,
    icon: Car,
  },
  luxury: {
    title: 'Luxury / Premium',
    subtitle: 'Mercedes E/C-Class, BMW 3/5 Series, Audi A4/A6',
    icon: Sparkles,
  },
  hatchback: {
    title: 'Hatchback / Compact',
    subtitle: 'Swift, Baleno, i20, Tiago, Altroz',
    icon: CarFront,
  },
  commercial: {
    title: 'Commercial Vehicle',
    subtitle: 'Shuttle, Mini-Bus, Tempo Traveller',
    icon: Users,
  },
};

const DISPLAY_CATEGORIES: VehicleCategory[] = [...INLINE_VEHICLE_CATEGORIES];

interface VehicleFormContentProps {
  editingVehicle?: CompanyVehicle | null;
  existingVehicles?: CompanyVehicle[];
  onClose: () => void;
  onSave: (vehicle: CompanyVehicle) => void;
}

const VehicleFormContent: React.FC<VehicleFormContentProps> = ({
  editingVehicle,
  existingVehicles,
  onClose,
  onSave,
}) => {
  const queryClient = useQueryClient();
  const [registrationNumber, setRegistrationNumber] = useState(
    editingVehicle?.registrationNumber || ''
  );
  const [makeAndModel, setMakeAndModel] = useState(editingVehicle?.makeAndModel || '');
  const [vehicleType, setVehicleType] = useState<VehicleCategory | ''>(
    editingVehicle?.vehicleType || ''
  );
  const [transmission, setTransmission] = useState<VehicleTransmission | ''>(
    editingVehicle?.transmission || ''
  );
  const [fuelType, setFuelType] = useState<VehicleFuelType | ''>(
    editingVehicle?.fuelType || ''
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Real-time Make & Model validation
  const handleMakeModelChange = (val: string) => {
    setMakeAndModel(val);
    if (errors.makeAndModel) {
      const err = validateVehicleMakeAndModel(val);
      setErrors((prev) => ({ ...prev, makeAndModel: err || '' }));
    }
  };

  const handleMakeModelBlur = () => {
    const err = validateVehicleMakeAndModel(makeAndModel);
    if (err) {
      setErrors((prev) => ({ ...prev, makeAndModel: err }));
    }
  };

  // Real-time auto-hyphenation and validation for registration number
  const handleRegChange = (val: string) => {
    const formatted = formatVehicleRegistration(val, registrationNumber);
    setRegistrationNumber(formatted);
    if (errors.registrationNumber) {
      const err = validateVehicleRegistration(formatted, existingVehicles, editingVehicle?.id);
      setErrors((prev) => ({ ...prev, registrationNumber: err || '' }));
    }
  };

  const handleRegBlur = () => {
    const err = validateVehicleRegistration(registrationNumber, existingVehicles, editingVehicle?.id);
    if (err) {
      setErrors((prev) => ({ ...prev, registrationNumber: err }));
    }
  };

  const handleTransmissionSelect = (trans: VehicleTransmission) => {
    setTransmission(trans);
    if (errors.transmission) {
      setErrors((prev) => ({ ...prev, transmission: '' }));
    }
  };

  const handleFuelSelect = (f: VehicleFuelType) => {
    setFuelType(f);
    if (errors.fuelType) {
      setErrors((prev) => ({ ...prev, fuelType: '' }));
    }
  };

  const handleCategorySelect = (cat: VehicleCategory) => {
    setVehicleType(cat);
    if (errors.vehicleType) {
      setErrors((prev) => ({ ...prev, vehicleType: '' }));
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // 1. Make & Model (mandatory, min 3 chars, letters required, safe chars)
    const makeModelErr = validateVehicleMakeAndModel(makeAndModel);
    if (makeModelErr) {
      errs.makeAndModel = makeModelErr;
    }

    // 2. Registration Number (mandatory, exact Indian syntax: State-RTO-Series-Number)
    const regErr = validateVehicleRegistration(registrationNumber, existingVehicles, editingVehicle?.id);
    if (regErr) {
      errs.registrationNumber = regErr;
    }

    // 3. Transmission (mandatory)
    if (!transmission) {
      errs.transmission = 'Transmission is mandatory. Please select Automatic or Manual';
    } else if (!(VEHICLE_TRANSMISSIONS as readonly string[]).includes(transmission)) {
      errs.transmission = 'Invalid transmission selected';
    }

    // 4. Powertrain & Fuel Type (mandatory)
    if (!fuelType) {
      errs.fuelType = 'Powertrain & Fuel Type is mandatory. Please select an option';
    } else if (!(INLINE_VEHICLE_FUEL_TYPES as readonly string[]).includes(fuelType)) {
      errs.fuelType = 'Invalid fuel type selected';
    }

    // 5. Vehicle Category / Body Type (mandatory)
    if (!vehicleType) {
      errs.vehicleType = 'Vehicle category is mandatory. Please select a category';
    } else if (!(VEHICLE_CATEGORIES as readonly string[]).includes(vehicleType)) {
      errs.vehicleType = 'Choose a vehicle type: car, pickup, van, or traveller.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validate()) return;
    if (!transmission || !fuelType || !vehicleType) return;

    setIsSubmitting(true);

    // If editing existing vehicle specifications -> PATCH /api/v1/company/vehicles/:id
    if (editingVehicle) {
      const updatePayload: UpdateVehiclePayload = {};
      const trimmedModel = makeAndModel.trim();
      const formattedPlate = registrationNumber.trim().toUpperCase();

      if (trimmedModel !== editingVehicle.makeAndModel) {
        updatePayload.makeAndModel = trimmedModel;
      }
      if (formattedPlate !== editingVehicle.registrationNumber) {
        updatePayload.registrationNumber = formattedPlate;
      }
      if (transmission !== editingVehicle.transmission) {
        updatePayload.transmission = transmission;
      }
      if (fuelType !== editingVehicle.fuelType) {
        updatePayload.fuelType = fuelType;
      }
      if (vehicleType !== editingVehicle.vehicleType) {
        updatePayload.vehicleType = vehicleType;
      }

      // If no fields changed
      if (Object.keys(updatePayload).length === 0) {
        toast.info('No Changes', 'No vehicle specifications were modified.');
        setIsSubmitting(false);
        onClose();
        return;
      }

      try {
        const response = await updateCompanyVehicleApi(editingVehicle.id, updatePayload);
        const updatedVehicle = mapBackendVehicleToCompanyVehicle(response.data.vehicle);

        // Synchronously update in-memory cache across active and inactive screens
        queryClient.setQueriesData<CompanyVehicle[]>(
          { queryKey: ['companyVehicles'] },
          (oldData) => {
            if (!oldData || !Array.isArray(oldData)) return oldData;
            return oldData.map((v) => (v.id === updatedVehicle.id ? updatedVehicle : v));
          }
        );

        // Invalidate all vehicle queries and sidebar counts across the entire portal
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all }),
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot }),
          queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY }),
        ]);
        onSave(updatedVehicle);

        toast.success(
          response.message || PORTAL_MESSAGES.FLEET.UPDATE_SUCCESS,
          `${updatedVehicle.makeAndModel} (${updatedVehicle.registrationNumber}) has been updated.`
        );
        onClose();
      } catch (err: unknown) {
        if (err instanceof VehicleApiError) {
          if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
            setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
          }

          const details = err.details?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message));

          if (err.statusCode === HTTP_STATUS.CONFLICT) {
            toast.error(`Registration Conflict (${HTTP_STATUS.CONFLICT})`, err.message, { details });
          } else if (err.statusCode === HTTP_STATUS.NOT_FOUND) {
            toast.error(`Vehicle Not Found (${HTTP_STATUS.NOT_FOUND})`, err.message);
          } else if (err.statusCode === HTTP_STATUS.BAD_REQUEST) {
            toast.error(`Validation Error (${HTTP_STATUS.BAD_REQUEST})`, err.message, { details });
          } else if (err.statusCode === HTTP_STATUS.UNAUTHORIZED) {
            toast.error(`Unauthorized (${HTTP_STATUS.UNAUTHORIZED})`, err.message);
          } else {
            toast.error('Failed to Update Vehicle', err.message, { details });
          }
        } else {
          toast.error(
            'Error Updating Vehicle',
            (err as Error).message || 'An unexpected error occurred while updating the vehicle.'
          );
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Adding new vehicle -> POST /api/v1/company/vehicles
    try {
      const response = await addCompanyVehicleApi({
        makeAndModel: makeAndModel.trim(),
        registrationNumber: registrationNumber.trim().toUpperCase(),
        transmission,
        fuelType,
        vehicleType,
        isAvailable: true,
      });

      // 1. Success handling (201 Created)
      const newVehicle = mapBackendVehicleToCompanyVehicle(response.data.vehicle);

      // Synchronously inject new vehicle into in-memory cache so all screens (including booking) reflect it instantly
      queryClient.setQueriesData<CompanyVehicle[]>(
        { queryKey: ['companyVehicles'] },
        (oldData) => {
          if (!oldData || !Array.isArray(oldData)) return [newVehicle];
          if (oldData.some((v) => v.id === newVehicle.id)) return oldData;
          return [newVehicle, ...oldData];
        }
      );

      // Invalidate all vehicle queries and sidebar counts across the entire portal without restricting to active
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY }),
      ]);
      onSave(newVehicle);

      // 2. Success Toast notification
      toast.success(
        response.message || 'Vehicle added successfully.',
        `${newVehicle.makeAndModel} (${newVehicle.registrationNumber}) has been added to your corporate fleet.`
      );

      onClose();
    } catch (err: unknown) {
      // 3. Error handling (400 VALIDATION_ERROR, 401 UNAUTHORIZED, 409 CONFLICT, etc.)
      if (err instanceof VehicleApiError) {
        // Set inline field errors on the form if returned by backend
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
        }

        const details = err.details?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message));

        if (err.statusCode === HTTP_STATUS.CONFLICT) {
          // Registration number already exists across the platform
          toast.error(
            `Registration Conflict (${HTTP_STATUS.CONFLICT})`,
            err.message,
            { details }
          );
        } else if (err.statusCode === HTTP_STATUS.BAD_REQUEST) {
          // Payload validation failed
          toast.error(
            `Validation Error (${HTTP_STATUS.BAD_REQUEST})`,
            err.message,
            { details }
          );
        } else if (err.statusCode === HTTP_STATUS.UNAUTHORIZED) {
          // Token absent, invalid, or expired
          toast.error(
            `Unauthorized (${HTTP_STATUS.UNAUTHORIZED})`,
            err.message
          );
        } else {
          // General HTTP error or network error
          toast.error(
            'Failed to Add Vehicle',
            err.message,
            { details }
          );
        }
      } else {
        toast.error(
          'Error Adding Vehicle',
          (err as Error).message || 'An unexpected error occurred while saving the vehicle.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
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
        {/* 1. Make & Model + Registration Plate (First Section) */}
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
              onChange={(e) => handleMakeModelChange(e.target.value)}
              onBlur={handleMakeModelBlur}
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
              onBlur={handleRegBlur}
              placeholder="e.g. KL-32-AB-1234"
              maxLength={14}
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
                    {registrationNumber || 'KL-32-AB-1234'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Transmission & Powertrain */}
        <div className="fleet-form-row">
          {/* Transmission */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Transmission</span>
              <span className="fleet-label-req">*</span>
            </label>
            <div className={`fleet-segmented-control ${errors.transmission ? 'has-error' : ''}`}>
              {[...VEHICLE_TRANSMISSIONS].reverse().map((trans) => {
                const isSelected = transmission === trans;
                return (
                  <button
                    key={trans}
                    type="button"
                    onClick={() => handleTransmissionSelect(trans)}
                    className={`fleet-segment-btn ${isSelected ? 'active' : ''}`}
                  >
                    {isSelected && <Check size={13} />}
                    <span style={{ textTransform: 'capitalize' }}>{trans}</span>
                  </button>
                );
              })}
            </div>
            {errors.transmission && (
              <span className="fleet-input-error-msg">
                <AlertCircle size={12} /> {errors.transmission}
              </span>
            )}
          </div>

          {/* Powertrain & Fuel Type */}
          <div className="fleet-form-group">
            <label className="fleet-label">
              <span>Powertrain &amp; Fuel Type</span>
              <span className="fleet-label-req">*</span>
            </label>
            <div className={`fleet-fuel-grid ${errors.fuelType ? 'has-error' : ''}`}>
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
                    onClick={() => handleFuelSelect(f.type)}
                    className={`fleet-fuel-btn ${isSelected ? 'active' : ''}`}
                    style={{ height: '40px', padding: '0 4px', fontSize: '11px' }}
                  >
                    <IconComponent size={13} />
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
            {errors.fuelType && (
              <span className="fleet-input-error-msg">
                <AlertCircle size={12} /> {errors.fuelType}
              </span>
            )}
          </div>
        </div>

        {/* 3. Vehicle Category / Body Type (Last Input Section, kept small & compact) */}
        <div className="fleet-form-group">
          <div className="fleet-category-header-row">
            <label className="fleet-label">
              <span>Vehicle Category / Body Type</span>
              <span className="fleet-label-req">*</span>
            </label>
            <span className="fleet-category-header-helper">
              Determines driver license class &amp; handling skill
            </span>
          </div>

          <div className={`fleet-category-compact-grid ${errors.vehicleType ? 'has-error' : ''}`}>
            {DISPLAY_CATEGORIES.map((cat) => {
              const config = CATEGORY_CONFIG[cat];
              const isSelected = vehicleType === cat;
              const IconComp = config.icon;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategorySelect(cat)}
                  className={`fleet-category-compact-btn ${isSelected ? 'active' : ''}`}
                  title={`${config.title}: ${config.subtitle}`}
                >
                  {isSelected && (
                    <div className="fleet-category-compact-check">
                      <Check size={11} strokeWidth={3} />
                    </div>
                  )}
                  <div className="fleet-category-compact-icon">
                    <IconComp size={16} />
                  </div>
                  <span className="fleet-category-compact-name">
                    {config.title}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.vehicleType && (
            <span className="fleet-input-error-msg">
              <AlertCircle size={12} /> {errors.vehicleType}
            </span>
          )}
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
          onClick={() => handleSubmit()}
          disabled={isSubmitting}
          className="fleet-btn-primary"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>{editingVehicle ? 'Updating Vehicle...' : 'Registering Vehicle...'}</span>
            </>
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
  existingVehicles,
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
        existingVehicles={existingVehicles}
        onClose={onClose}
        onSave={onSave}
      />
    </div>
  );
};

export default AddVehicleModal;
