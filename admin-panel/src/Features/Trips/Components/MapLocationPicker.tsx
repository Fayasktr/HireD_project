import React, { useState, useEffect, useRef } from 'react'
import { Compass } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

interface LocationCoordinates {
  address: string
  latitude: number
  longitude: number
}

interface MapLocationPickerProps {
  pickup: LocationCoordinates
  drop: LocationCoordinates
  onPickupChange: (loc: LocationCoordinates) => void
  onDropChange: (loc: LocationCoordinates) => void
}

const KERALA_PRESETS = [
  { name: 'Cochin Airport (Nedumbassery)', lat: 10.1518, lng: 76.4019, address: 'Cochin International Airport Cargo Terminal, Nedumbassery' },
  { name: 'Kakkanad Infopark Phase 2', lat: 10.0102, lng: 76.3639, address: 'Kakkanad Infopark Phase 2, Kochi' },
  { name: 'Ernakulam South Railway Station', lat: 9.9687, lng: 76.2897, address: 'Ernakulam Junction South Railway Station' },
  { name: 'Marine Drive / High Court', lat: 9.9816, lng: 76.2755, address: 'Marine Drive Walkway, High Court Junction, Kochi' },
  { name: 'Willingdon Island Port Wharf', lat: 9.9658, lng: 76.2731, address: 'Willingdon Island Wharf 4, Kochi Port' },
  { name: 'Aluva Metro & Bus Terminal', lat: 10.1116, lng: 76.3533, address: 'Aluva Metro Station North Entry, Aluva' },
]

export const MapLocationPicker: React.FC<MapLocationPickerProps> = ({
  pickup,
  drop,
  onPickupChange,
  onDropChange,
}) => {
  const [activePin, setActivePin] = useState<'pickup' | 'drop'>('pickup')
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const pickupMarkerRef = useRef<L.Marker | null>(null)
  const dropMarkerRef = useRef<L.Marker | null>(null)

  const latestStateRef = useRef({ activePin, pickup, drop, onPickupChange, onDropChange })
  useEffect(() => {
    latestStateRef.current = { activePin, pickup, drop, onPickupChange, onDropChange }
  })

  // Initialize Leaflet map safely
  useEffect(() => {
    if (!mapContainerRef.current) return
    if (mapInstanceRef.current) return

    try {
      // Default center around Kochi / Ernakulam
      const defaultLat = latestStateRef.current.pickup.latitude || 9.9816
      const defaultLng = latestStateRef.current.pickup.longitude || 76.2755

      const map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: 12,
        zoomControl: false,
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map)

      L.control.zoom({ position: 'bottomright' }).addTo(map)

      // Custom HTML Icons
      const createIcon = (color: string, label: string) =>
        L.divIcon({
          className: 'custom-map-marker',
          html: `
            <div style="background-color: ${color}; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.3); border: 2px solid white;">
              ${label}
            </div>
          `,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        })

      // Pickup Marker
      if (latestStateRef.current.pickup.latitude && latestStateRef.current.pickup.longitude) {
        pickupMarkerRef.current = L.marker([latestStateRef.current.pickup.latitude, latestStateRef.current.pickup.longitude], {
          icon: createIcon('#10B981', 'P'),
        })
          .addTo(map)
          .bindPopup('Pickup Location')
      }

      // Drop Marker
      if (latestStateRef.current.drop.latitude && latestStateRef.current.drop.longitude) {
        dropMarkerRef.current = L.marker([latestStateRef.current.drop.latitude, latestStateRef.current.drop.longitude], {
          icon: createIcon('#6F2794', 'D'),
        })
          .addTo(map)
          .bindPopup('Dropoff Location')
      }

      // Map Click Handler
      map.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng
        const roundedLat = Number(lat.toFixed(6))
        const roundedLng = Number(lng.toFixed(6))
        const current = latestStateRef.current

        if (current.activePin === 'pickup') {
          current.onPickupChange({
            address: current.pickup.address || `Pinned at [${roundedLat}, ${roundedLng}]`,
            latitude: roundedLat,
            longitude: roundedLng,
          })
        } else {
          current.onDropChange({
            address: current.drop.address || `Pinned at [${roundedLat}, ${roundedLng}]`,
            latitude: roundedLat,
            longitude: roundedLng,
          })
        }
      })

      mapInstanceRef.current = map
    } catch {
      // Graceful fallback for non-browser/test environments
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  // Sync markers when coordinates change
  useEffect(() => {
    if (!mapInstanceRef.current) return

    const createIcon = (color: string, label: string) =>
      L.divIcon({
        className: 'custom-map-marker',
        html: `
          <div style="background-color: ${color}; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.3); border: 2px solid white;">
            ${label}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })

    if (pickup.latitude && pickup.longitude) {
      if (pickupMarkerRef.current) {
        pickupMarkerRef.current.setLatLng([pickup.latitude, pickup.longitude])
      } else {
        pickupMarkerRef.current = L.marker([pickup.latitude, pickup.longitude], {
          icon: createIcon('#10B981', 'P'),
        }).addTo(mapInstanceRef.current)
      }
    }

    if (drop.latitude && drop.longitude) {
      if (dropMarkerRef.current) {
        dropMarkerRef.current.setLatLng([drop.latitude, drop.longitude])
      } else {
        dropMarkerRef.current = L.marker([drop.latitude, drop.longitude], {
          icon: createIcon('#6F2794', 'D'),
        }).addTo(mapInstanceRef.current)
      }
    }
  }, [pickup.latitude, pickup.longitude, drop.latitude, drop.longitude])

  const handleSelectPreset = (preset: typeof KERALA_PRESETS[0]) => {
    if (activePin === 'pickup') {
      onPickupChange({
        address: preset.address,
        latitude: preset.lat,
        longitude: preset.lng,
      })
    } else {
      onDropChange({
        address: preset.address,
        latitude: preset.lat,
        longitude: preset.lng,
      })
    }

    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([preset.lat, preset.lng], 13)
    }
  }

  return (
    <div className="space-y-3">
      {/* Pin Selector Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-2.5 rounded-xl border border-border">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePin('pickup')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activePin === 'pickup'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-surface text-text border border-border hover:bg-gray-100'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
            Pick on Map: Pickup Location (Green)
          </button>

          <button
            type="button"
            onClick={() => setActivePin('drop')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activePin === 'drop'
                ? 'bg-primary text-white shadow-xs'
                : 'bg-surface text-text border border-border hover:bg-gray-100'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-purple-300" />
            Pick on Map: Drop Location (Violet)
          </button>
        </div>

        <span className="text-[11px] text-text-muted font-medium">
          Click map or choose hub below to drop pin
        </span>
      </div>

      {/* Interactive Leaflet Map Container */}
      <div
        ref={mapContainerRef}
        data-testid="leaflet-map-container"
        className="w-full h-56 sm:h-64 rounded-2xl border border-border overflow-hidden bg-gray-100 relative z-0 shadow-2xs"
      />

      {/* Quick Kerala Hub Presets */}
      <div>
        <div className="flex items-center gap-1 text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1.5">
          <Compass className="w-3.5 h-3.5 text-primary" />
          <span>Quick Hub Presets for {activePin === 'pickup' ? 'Pickup' : 'Drop'}:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KERALA_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className="text-[11px] px-2.5 py-1 bg-surface border border-border hover:border-primary/40 hover:text-primary rounded-lg text-text font-medium transition-colors cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Live Coordinate Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="p-2.5 bg-emerald-50/60 border border-emerald-200/80 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="font-bold text-emerald-950">Pickup Coordinates:</span>
          </div>
          <span className="font-mono text-emerald-800 text-[11px]">
            {pickup.latitude ? `${pickup.latitude.toFixed(4)}, ${pickup.longitude.toFixed(4)}` : 'Not picked'}
          </span>
        </div>

        <div className="p-2.5 bg-purple-50/60 border border-purple-200/80 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-bold text-primary-dark">Drop Coordinates:</span>
          </div>
          <span className="font-mono text-primary text-[11px]">
            {drop.latitude ? `${drop.latitude.toFixed(4)}, ${drop.longitude.toFixed(4)}` : 'Not picked'}
          </span>
        </div>
      </div>
    </div>
  )
}
