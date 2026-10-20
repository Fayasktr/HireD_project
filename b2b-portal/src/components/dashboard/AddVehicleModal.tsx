import React, { useState, useEffect } from 'react';
import {
  X,
  CarFront,
  Check,
  AlertCircle,
  Zap,
  Fuel,
  ShieldCheck,
} from 'lucide-react';
import type {
  CompanyVehicle,
  VehicleCategory,
  VehicleTransmission,
  VehicleFuelType,
  VehicleStatus,
} from './fleetTypes';

export interface AddVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vehicle: CompanyVehicle) => void;
  editingVehicle?: CompanyVehicle | null;
}

const CATEGORY_DEFAULTS: Record<VehicleCategory, { seats: number; label: string }> = {
  hatchback: { seats: 4, label: 'Hatchback' },
  sedan: { seats: 4, label: 'Sedan' },
  suv: { seats: 5, label: 'SUV' },
  mpv: { seats: 7, label: 'MPV' },
  luxury: { seats: 4, label: 'Luxury' },
};

export const AddVehicleModal: React.FC<AddVehicleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingVehicle,
}) => {
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [makeAndModel, setMakeAndModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('sedan');
  const [transmission, setTransmission] = useState<VehicleTransmission>('automatic');
  const [fuelType, setFuelType] = useState<VehicleFuelType>('petrol');
  const [seatingCapacity, setSeatingCapacity] = useState<number>(4);
  const [status, setStatus] = useState<VehicleStatus>('available');
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state when editingVehicle or modal open state changes
  useEffect(() => {
    if (editingVehicle) {
      setRegistrationNumber(editingVehicle.registrationNumber);
      setMakeAndModel(editingVehicle.makeAndModel);
      setVehicleType(editingVehicle.vehicleType);
      setTransmission(editingVehicle.transmission);
      setFuelType(editingVehicle.fuelType);
      setSeatingCapacity(editingVehicle.seatingCapacity);
      setStatus(editingVehicle.status);
      setNotes(editingVehicle.notes || '');
    } else {
      setRegistrationNumber('');
      setMakeAndModel('');
      setVehicleType('sedan');
      setTransmission('automatic');
      setFuelType('petrol');
      setSeatingCapacity(4);
      setStatus('available');
      setNotes('');
    }
    setErrors({});
  }, [editingVehicle, isOpen]);

  if (!isOpen) return null;

  // Format and validate registration number (Indian standard plates)
  const handleRegChange = (val: string) => {
    // Force uppercase and clean illegal characters
    const upper = val.toUpperCase().replace(/[^A-Z0-9-\s]/g, '');
    setRegistrationNumber(upper);
    if (errors.registrationNumber) {
      setErrors((prev) => ({ ...prev, registrationNumber: '' }));
    }
  };

  const handleCategoryChange = (cat: VehicleCategory) => {
    setVehicleType(cat);
    // Auto-suggest seating capacity if untouched
    if (!editingVehicle) {
      setSeatingCapacity(CATEGORY_DEFAULTS[cat].seats);
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // Indian plate regex: e.g., KA 01 MJ 4920 or KA-01-MJ-4920 or DL 3C AB 1234
    const plateRegex = /^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{4}$/;
    const cleanPlate = registrationNumber.trim();

    if (!cleanPlate) {
      errs.registrationNumber = 'Registration number is required';
    } else if (!plateRegex.test(cleanPlate)) {
      errs.registrationNumber = 'Enter a valid license plate (e.g. KA-01-MJ-4052)';
    }

    if (!makeAndModel.trim()) {
      errs.makeAndModel = 'Make & Model name is required';
    } else if (makeAndModel.trim().length < 3) {
      errs.makeAndModel = 'Make & Model must be at least 3 characters';
    }

    if (!seatingCapacity || seatingCapacity < 1 || seatingCapacity > 20) {
      errs.seatingCapacity = 'Enter a valid seating capacity between 1 and 20';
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
      seatingCapacity: Number(seatingCapacity),
      status,
      addedAt: editingVehicle?.addedAt || new Date().toISOString().split('T')[0],
      notes: notes.trim() || undefined,
    };

    setTimeout(() => {
      onSave(vehicleData);
      setIsSubmitting(false);
      onClose();
    }, 250);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 text-left max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <CarFront size={20} />
            </div>
            <div>
              <h3 id="vehicle-modal-title" className="text-base font-bold text-slate-900">
                {editingVehicle ? 'Edit Vehicle Specifications' : 'Register New Corporate Vehicle'}
              </h3>
              <p className="text-xs text-slate-500">
                {editingVehicle
                  ? 'Update fleet details and current operational deployment'
                  : 'Add a company-owned or leased vehicle to your dispatch roster'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1 flex-1">
          {/* Row 1: Registration Plate & Make/Model */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Plate <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => handleRegChange(e.target.value)}
                placeholder="KA-01-MJ-4052"
                className={`w-full px-3 py-2 text-xs font-mono font-bold tracking-wider rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 transition ${
                  errors.registrationNumber
                    ? 'border-rose-400 focus:ring-rose-200'
                    : 'border-slate-300 focus:ring-indigo-200 focus:border-indigo-600'
                }`}
              />
              {errors.registrationNumber ? (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1 font-medium">
                  <AlertCircle size={12} /> {errors.registrationNumber}
                </p>
              ) : (
                <p className="text-[10.5px] text-slate-400 mt-1">Standard state vehicle code</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Make &amp; Model <span className="text-rose-500">*</span>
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
                placeholder="e.g. Toyota Innova Crysta"
                className={`w-full px-3 py-2 text-xs font-medium rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 transition ${
                  errors.makeAndModel
                    ? 'border-rose-400 focus:ring-rose-200'
                    : 'border-slate-300 focus:ring-indigo-200 focus:border-indigo-600'
                }`}
              />
              {errors.makeAndModel && (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1 font-medium">
                  <AlertCircle size={12} /> {errors.makeAndModel}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Vehicle Category Segmented Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Vehicle Category <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {(['hatchback', 'sedan', 'suv', 'mpv', 'luxury'] as VehicleCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`py-2 px-1 text-center rounded-xl text-xs font-semibold border transition ${
                    vehicleType === cat
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="capitalize block">{cat}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Row 3: Transmission & Seating Capacity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Transmission <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['automatic', 'manual'] as VehicleTransmission[]).map((trans) => (
                  <button
                    key={trans}
                    type="button"
                    onClick={() => setTransmission(trans)}
                    className={`py-2 px-3 text-center rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                      transmission === trans
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {transmission === trans && <Check size={14} className="text-indigo-600" />}
                    <span className="capitalize">{trans}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Seating Capacity (Pax) <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                {[4, 5, 6, 7].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSeatingCapacity(num)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition ${
                      seatingCapacity === num
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {num}
                  </button>
                ))}
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={seatingCapacity}
                  onChange={(e) => setSeatingCapacity(Number(e.target.value))}
                  className="w-14 px-2 py-1.5 text-xs font-bold text-center rounded-lg border border-slate-300 bg-white"
                  title="Custom seating capacity"
                />
              </div>
              {errors.seatingCapacity && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.seatingCapacity}</p>
              )}
            </div>
          </div>

          {/* Row 4: Fuel Type Chips */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Powertrain / Fuel Type <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { type: 'electric', label: 'Electric (EV)', icon: Zap, color: 'emerald' },
                  { type: 'petrol', label: 'Petrol', icon: Fuel, color: 'blue' },
                  { type: 'diesel', label: 'Diesel', icon: Fuel, color: 'amber' },
                  { type: 'cng', label: 'CNG Green', icon: Zap, color: 'teal' },
                ] as const
              ).map((f) => {
                const IconComponent = f.icon;
                const isSelected = fuelType === f.type;
                return (
                  <button
                    key={f.type}
                    type="button"
                    onClick={() => setFuelType(f.type)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center justify-center gap-1 transition ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <IconComponent
                      size={14}
                      className={isSelected ? 'text-indigo-600' : 'text-slate-400'}
                    />
                    <span className="text-[11px]">{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 5: Operational Status (when editing or setting status) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Operational Dispatch Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    val: 'available',
                    label: 'Available (Ready)',
                    activeClass: 'bg-emerald-50 text-emerald-700 border-emerald-500 font-bold',
                  },
                  {
                    val: 'on_trip',
                    label: 'On Active Trip',
                    activeClass: 'bg-blue-50 text-blue-700 border-blue-500 font-bold',
                  },
                  {
                    val: 'maintenance',
                    label: 'In Maintenance',
                    activeClass: 'bg-amber-50 text-amber-700 border-amber-500 font-bold',
                  },
                ] as const
              ).map((st) => (
                <button
                  key={st.val}
                  type="button"
                  onClick={() => setStatus(st.val)}
                  className={`py-2 px-2 rounded-xl text-xs border text-center transition ${
                    status === st.val
                      ? st.activeClass
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Row 6: Operational Notes / VIN */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Fleet Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Dedicated airport shuttle, Fastag linked, insured till Nov 2026"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-600 transition"
            />
          </div>

          {/* Safety Compliance Banner */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            <span>Vehicles added here are instantly available in your corporate booking modal.</span>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-98 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Saving Vehicle...</span>
              ) : (
                <>
                  <Check size={14} />
                  <span>{editingVehicle ? 'Update Vehicle' : 'Register Vehicle'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddVehicleModal;
