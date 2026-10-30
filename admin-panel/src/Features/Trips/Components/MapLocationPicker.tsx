import React, { useState } from 'react'
import { MapPin, Navigation, Compass, AlertCircle } from 'lucide-react'
import { LocationPickerModal } from '@/Components/Location/LocationPickerModal'

export interface LocationCoordinates {
  address: string
  latitude: number
  longitude: number
}

export interface MapLocationPickerProps {
  pickup: LocationCoordinates
  drop: LocationCoordinates
  onPickupChange: (loc: LocationCoordinates) => void
  onDropChange: (loc: LocationCoordinates) => void
  pickupError?: string
  dropError?: string
  pickupId?: string
  dropId?: string
}

export const MapLocationPicker: React.FC<MapLocationPickerProps> = ({
  pickup,
  drop,
  onPickupChange,
  onDropChange,
  pickupError,
  dropError,
  pickupId = 'pickupAddr',
  dropId = 'dropAddr',
}) => {
  const [activePicker, setActivePicker] = useState<'pickup' | 'destination' | null>(null)

  return (
    <div className="space-y-4">
      {/* 2-Column Location Inputs (Matching B2B Portal BookingTransitModeSection) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. PICKUP LOCATION FIELD */}
        <div className="form-field-group">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={pickupId}
              className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              Pickup Location (Pickup Address) <span className="text-rose-500 font-bold">*</span>
            </label>
            {pickup.latitude ? (
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                {pickup.latitude.toFixed(4)}, {pickup.longitude.toFixed(4)}
              </span>
            ) : null}
          </div>

          <div
            onClick={() => setActivePicker('pickup')}
            className={`flex items-center gap-2.5 px-3 py-2.5 bg-white border rounded-xl hover:border-emerald-500 transition-all shadow-2xs group cursor-pointer ${
              pickupError ? 'border-rose-400 ring-1 ring-rose-400' : 'border-gray-200'
            }`}
          >
            <MapPin className="w-4 h-4 text-emerald-600 shrink-0 group-hover:scale-110 transition-transform" />
            <input
              id={pickupId}
              type="text"
              value={pickup.address || ''}
              onChange={(e) => onPickupChange({ ...pickup, address: e.target.value })}
              placeholder="Click to search or pin on map..."
              className="w-full text-xs text-text bg-transparent font-medium placeholder:text-gray-400 focus:outline-hidden cursor-pointer"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setActivePicker('pickup')
              }}
              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-200 shrink-0 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Navigation className="w-3 h-3 text-emerald-600" />
              <span>Map Pin</span>
            </button>
          </div>

          {pickupError && (
            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {pickupError}
            </p>
          )}
        </div>

        {/* 2. DROP LOCATION FIELD */}
        <div className="form-field-group">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={dropId}
              className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
              Drop Destination (Drop Location) <span className="text-rose-500 font-bold">*</span>
            </label>
            {drop.latitude ? (
              <span className="text-[10px] font-mono text-primary bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                {drop.latitude.toFixed(4)}, {drop.longitude.toFixed(4)}
              </span>
            ) : null}
          </div>

          <div
            onClick={() => setActivePicker('destination')}
            className={`flex items-center gap-2.5 px-3 py-2.5 bg-white border rounded-xl hover:border-primary transition-all shadow-2xs group cursor-pointer ${
              dropError ? 'border-rose-400 ring-1 ring-rose-400' : 'border-gray-200'
            }`}
          >
            <MapPin className="w-4 h-4 text-primary shrink-0 group-hover:scale-110 transition-transform" />
            <input
              id={dropId}
              type="text"
              value={drop.address || ''}
              onChange={(e) => onDropChange({ ...drop, address: e.target.value })}
              placeholder="Click to search or pin on map..."
              className="w-full text-xs text-text bg-transparent font-medium placeholder:text-gray-400 focus:outline-hidden cursor-pointer"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setActivePicker('destination')
              }}
              className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-primary-dark text-[11px] font-bold rounded-lg border border-purple-200 shrink-0 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Compass className="w-3 h-3 text-primary" />
              <span>Map Pin</span>
            </button>
          </div>

          {dropError && (
            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {dropError}
            </p>
          )}
        </div>
      </div>

      {/* Reusable Leaflet Location Picker Modal (Directly ported from B2B Portal) */}
      <LocationPickerModal
        isOpen={activePicker !== null}
        onClose={() => setActivePicker(null)}
        title={activePicker === 'pickup' ? 'Select Pickup Location' : 'Select Drop Location'}
        pointType={activePicker || 'pickup'}
        currentAddress={activePicker === 'pickup' ? pickup.address : drop.address}
        initialCoords={
          activePicker === 'pickup'
            ? { lat: pickup.latitude, lng: pickup.longitude }
            : { lat: drop.latitude, lng: drop.longitude }
        }
        onConfirm={(loc) => {
          if (activePicker === 'pickup') {
            onPickupChange({
              address: loc.address,
              latitude: loc.lat,
              longitude: loc.lng,
            })
          } else {
            onDropChange({
              address: loc.address,
              latitude: loc.lat,
              longitude: loc.lng,
            })
          }
        }}
      />
    </div>
  )
}
