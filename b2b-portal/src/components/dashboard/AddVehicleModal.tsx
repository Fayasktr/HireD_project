import React, { useState } from 'react';
import {
  X,
  CarFront,
  Check,
  AlertCircle,
  Zap,
  Fuel,
  ShieldCheck,
  Minus,
  Plus,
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

const CATEGORY_CONFIG: Record<
  VehicleCategory,
  { defaultSeats: number; label: string; desc: string }
> = {
  sedan: { defaultSeats: 4, label: 'Sedan', desc: 'Executive solo & pair transit' },
  suv: { defaultSeats: 5, label: 'SUV', desc: 'Spacious luggage & highway trips' },
  mpv: { defaultSeats: 7, label: 'MPV', desc: 'Team transfers & group airport runs' },
  luxury: { defaultSeats: 4, label: 'Luxury', desc: 'Board members & VIP client visits' },
  hatchback: { defaultSeats: 4, label: 'Hatchback', desc: 'Compact intra-city transit' },
};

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
    editingVehicle?.vehicleType || 'sedan'
  );
  const [transmission, setTransmission] = useState<VehicleTransmission>(
    editingVehicle?.transmission || 'automatic'
  );
  const [fuelType, setFuelType] = useState<VehicleFuelType>(
    editingVehicle?.fuelType || 'petrol'
  );
  const [seatingCapacity, setSeatingCapacity] = useState<number>(
    editingVehicle?.seatingCapacity || 4
  );
  const [status, setStatus] = useState<VehicleStatus>(editingVehicle?.status || 'available');
  const [notes, setNotes] = useState(editingVehicle?.notes || '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Format and validate registration number (Indian standard format)
  const handleRegChange = (val: string) => {
    const upper = val.toUpperCase().replace(/[^A-Z0-9-\s]/g, '');
    setRegistrationNumber(upper);
    if (errors.registrationNumber) {
      setErrors((prev) => ({ ...prev, registrationNumber: '' }));
    }
  };

  const handleCategorySelect = (cat: VehicleCategory) => {
    setVehicleType(cat);
    if (!editingVehicle) {
      setSeatingCapacity(CATEGORY_CONFIG[cat].defaultSeats);
    }
  };

  const handleSeatChange = (delta: number) => {
    setSeatingCapacity((prev) => Math.max(1, Math.min(20, prev + delta)));
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // Indian plate regex: e.g. KA-01-MJ-4052 or KA 01 MJ 4052 or DL 3C AB 1234
    const plateRegex = /^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{4}$/;
    const cleanPlate = registrationNumber.trim();

    if (!cleanPlate) {
      errs.registrationNumber = 'Registration plate number is required';
    } else if (!plateRegex.test(cleanPlate)) {
      errs.registrationNumber = 'Enter a valid Indian plate format (e.g. KA-01-MJ-4052)';
    }

    if (!makeAndModel.trim()) {
      errs.makeAndModel = 'Make & Model name is required';
    } else if (makeAndModel.trim().length < 3) {
      errs.makeAndModel = 'Make & Model must be at least 3 characters';
    }

    if (!seatingCapacity || seatingCapacity < 1 || seatingCapacity > 20) {
      errs.seatingCapacity = 'Enter a seating capacity between 1 and 20';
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
    }, 200);
  };

  return (
    <div className="fleet-modal-dialog">
      {/* Modal Header */}
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-[#3B50F0] flex items-center justify-center shrink-0 border border-indigo-100">
            <CarFront size={20} />
          </div>
          <div>
            <h2 id="vehicle-modal-title" className="text-base font-bold text-slate-900 tracking-tight">
              {editingVehicle ? 'Edit Vehicle Specifications' : 'Register New Corporate Vehicle'}
            </h2>
            <p className="text-xs text-slate-500">
              {editingVehicle
                ? 'Update fleet metadata and operational dispatch status'
                : 'Add a company car to your on-demand corporate chauffeur roster'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>

      {/* Modal Form Scroll Area */}
      <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5 flex-1 bg-white">
        {/* Section 1: Identification */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              1. Vehicle Identity
            </span>
            <span className="text-[11px] text-slate-400">All fields marked with * are required</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Make & Model */}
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
                placeholder="e.g. Toyota Innova Crysta 2.4 ZX"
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

            {/* Registration Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => handleRegChange(e.target.value)}
                placeholder="e.g. KA-01-MJ-4052"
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
                /* Live HSRP Plate Preview */
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[10.5px] text-slate-400">Plate Preview:</span>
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
        </div>

        <div className="border-t border-slate-100" />

        {/* Section 2: Category & Specifications */}
        <div className="space-y-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
            2. Category &amp; Dimensions
          </span>

          {/* Category Segmented Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Vehicle Category <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['sedan', 'suv', 'mpv', 'luxury', 'hatchback'] as VehicleCategory[]).map((cat) => {
                const isSelected = vehicleType === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
                    className={`p-2.5 rounded-xl text-left border transition flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50/80 border-indigo-600 text-indigo-900 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="capitalize font-bold text-xs">{cat}</span>
                      {isSelected && <Check size={13} className="text-indigo-600" />}
                    </div>
                    <span className="text-[10.5px] text-slate-500 font-medium">
                      {CATEGORY_CONFIG[cat].defaultSeats} Seats
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seating Capacity & Transmission */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {/* Seating Capacity with Counter */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Seating Capacity (Excl. Chauffeur) <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center border border-slate-300 rounded-xl bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => handleSeatChange(-1)}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-12 text-center font-bold text-sm text-slate-900">
                    {seatingCapacity}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSeatChange(1)}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {[4, 5, 7].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSeatingCapacity(num)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        seatingCapacity === num
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {num} Pax
                    </button>
                  ))}
                </div>
              </div>
              {errors.seatingCapacity && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.seatingCapacity}</p>
              )}
            </div>

            {/* Transmission Segmented Radio */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Transmission <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['automatic', 'manual'] as VehicleTransmission[]).map((trans) => {
                  const isSelected = transmission === trans;
                  return (
                    <button
                      key={trans}
                      type="button"
                      onClick={() => setTransmission(trans)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-700 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected && <Check size={13} className="text-indigo-600" />}
                      <span className="capitalize">{trans}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100" />

        {/* Section 3: Powertrain & Fuel Type */}
        <div className="space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
            3. Powertrain &amp; Fuel
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { type: 'electric', label: 'Electric (EV)', icon: Zap },
                { type: 'petrol', label: 'Petrol', icon: Fuel },
                { type: 'diesel', label: 'Diesel', icon: Fuel },
                { type: 'cng', label: 'CNG Green', icon: Zap },
              ] as const
            ).map((f) => {
              const IconComponent = f.icon;
              const isSelected = fuelType === f.type;
              return (
                <button
                  key={f.type}
                  type="button"
                  onClick={() => setFuelType(f.type)}
                  className={`p-2.5 rounded-xl text-left border flex flex-col items-start gap-1 transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-600 text-indigo-900 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <IconComponent
                      size={15}
                      className={isSelected ? 'text-indigo-600' : 'text-slate-400'}
                    />
                    {isSelected && <Check size={12} className="text-indigo-600" />}
                  </div>
                  <span className="text-xs font-bold mt-1">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100" />

        {/* Section 4: Operational Status & Notes */}
        <div className="space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
            4. Dispatch Availability &amp; Notes
          </span>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Current Operational Dispatch Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    val: 'available',
                    label: 'Available (Ready)',
                    activeClass: 'bg-emerald-50 text-emerald-800 border-emerald-500 font-bold',
                  },
                  {
                    val: 'on_trip',
                    label: 'On Active Trip',
                    activeClass: 'bg-blue-50 text-blue-800 border-blue-500 font-bold',
                  },
                  {
                    val: 'maintenance',
                    label: 'In Maintenance',
                    activeClass: 'bg-amber-50 text-amber-800 border-amber-500 font-bold',
                  },
                ] as const
              ).map((st) => {
                const isSelected = status === st.val;
                return (
                  <button
                    key={st.val}
                    type="button"
                    onClick={() => setStatus(st.val)}
                    className={`py-2 px-2 rounded-xl text-xs border text-center transition cursor-pointer ${
                      isSelected
                        ? st.activeClass
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Fleet Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Assigned to Airport Executive Shuttle, Fastag active, comprehensive insurance"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-600 transition"
            />
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            <span>
              Registered vehicles automatically sync with your Corporate Booking &amp; Dispatch Desk.
            </span>
          </div>
        </div>

        {/* Modal Actions Footer */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3 sticky bottom-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary-indigo px-5 py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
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
      </form>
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
