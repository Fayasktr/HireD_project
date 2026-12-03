import React, { useState } from 'react'
import { MapPin, AlertCircle } from 'lucide-react'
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
  pickupLabel?: string
  dropLabel?: string
  dropRequired?: boolean
  dropDisabled?: boolean
  dropDisabledBadge?: string
  dropPlaceholder?: string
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
  pickupLabel = 'Pickup Location',
  dropLabel = 'Destination',
  dropRequired = true,
  dropDisabled = false,
  dropDisabledBadge,
  dropPlaceholder = 'Click to search or pin on map...',
}) => {
  const [activePicker, setActivePicker] = useState<'pickup' | 'destination' | null>(null)

  return (
    <div className="space-y-4">
      {/* 2-Column Location Inputs perfectly aligned without map pin button */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        {/* 1. PICKUP LOCATION FIELD */}
        <div className="form-field-group flex flex-col justify-start">
          <div className="flex items-center mb-1.5 h-5">
            <label
              htmlFor={pickupId}
              className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shrink-0" />
              {pickupLabel} <span className="text-rose-500 font-bold">*</span>
            </label>
          </div>

          <div
            onClick={() => setActivePicker('pickup')}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 bg-white border rounded-xl hover:border-emerald-500 transition-all shadow-2xs group cursor-pointer h-11 ${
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
          </div>

          {pickupError && (
            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {pickupError}
            </p>
          )}
        </div>

        {/* 2. DROP LOCATION FIELD */}
        <div className="form-field-group flex flex-col justify-start">
          <div className="flex items-center justify-between gap-2 mb-1.5 min-h-5">
            <label
              htmlFor={dropId}
              className={`text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5 ${
                dropDisabled ? 'cursor-default' : 'cursor-pointer'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block shrink-0" />
              {dropLabel} {dropRequired && <span className="text-rose-500 font-bold">*</span>}
            </label>
            {dropDisabled && dropDisabledBadge && (
              <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200 shrink-0">
                {dropDisabledBadge}
              </span>
            )}
          </div>

          <div
            onClick={() => {
              if (!dropDisabled) setActivePicker('destination')
            }}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 border rounded-xl transition-all shadow-2xs group h-11 ${
              dropDisabled
                ? 'bg-gray-100/80 border-gray-200 cursor-not-allowed opacity-75'
                : dropError
                  ? 'bg-white border-rose-400 ring-1 ring-rose-400 hover:border-primary cursor-pointer'
                  : 'bg-white border-gray-200 hover:border-primary cursor-pointer'
            }`}
          >
            <MapPin
              className={`w-4 h-4 text-primary shrink-0 transition-transform ${
                dropDisabled ? '' : 'group-hover:scale-110'
              }`}
            />
            <input
              id={dropId}
              type="text"
              value={drop.address || ''}
              disabled={dropDisabled}
              onChange={(e) => onDropChange({ ...drop, address: e.target.value })}
              placeholder={dropPlaceholder}
              className={`w-full text-xs text-text bg-transparent font-medium placeholder:text-gray-400 focus:outline-hidden ${
                dropDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
              }`}
            />
          </div>

          {dropError && (
            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {dropError}
            </p>
          )}
        </div>
      </div>

      {/* Reusable Leaflet Location Picker Modal */}
      <LocationPickerModal
        isOpen={activePicker !== null}
        onClose={() => setActivePicker(null)}
        title={activePicker === 'pickup' ? 'Select Pickup Location' : 'Select Destination'}
        pointType={activePicker || 'pickup'}
        currentAddress={activePicker === 'pickup' ? pickup.address : drop.address}
        initialCoords={
          activePicker === 'pickup'
            ? {
                lat: pickup.latitude || 9.9816,
                lng: pickup.longitude || 76.2755,
              }
            : {
                lat: drop.latitude || 10.0104,
                lng: drop.longitude || 76.3639,
              }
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
