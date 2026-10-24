import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Search,
  MapPin,
  X,
  Check,
  Navigation,
  Compass,
  Loader2,
} from 'lucide-react'
import {
  searchLocationsApi,
  reverseGeocodeApi,
  getPlaceCoordinatesApi,
  type GeocodingResult,
  POPULAR_CORPORATE_HUBS,
} from '@/Services/GeocodingService'
import { useDebounce } from '@/Hooks/UseDebounce'
import './LocationPicker.css'

const SEARCH_DEBOUNCE_DELAY_MS = 350

export interface LocationPickerModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  pointType: 'pickup' | 'destination'
  currentAddress: string
  initialCoords?: { lat: number; lng: number }
  onConfirm: (location: { address: string; lat: number; lng: number }) => void
}

// Default center: Kochi / Ernakulam commercial district
const DEFAULT_CENTER: [number, number] = [9.9816, 76.2755]

/**
 * High-Precision Map Pinpoint with Ground Target Reticle.
 * Tapered needle pin with sharp tip pointing directly at ground focal point.
 * Royal Violet brand gradient (#6F2794 -> #9D4EDD).
 */
const createPinIcon = (isPickup: boolean) => {
  const color1 = isPickup ? '#10B981' : '#6F2794'
  const color2 = isPickup ? '#059669' : '#9D4EDD'
  const reticleColor = isPickup ? '#10B981' : '#6F2794'

  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `
      <div style="width: 40px; height: 52px; position: relative; cursor: grab;">
        <svg width="40" height="52" viewBox="0 0 40 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 10px rgba(111, 39, 148, 0.35));">
          <defs>
            <linearGradient id="precisionPinGrad_${isPickup ? 'p' : 'd'}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${color1}"/>
              <stop offset="100%" stop-color="${color2}"/>
            </linearGradient>
          </defs>

          <!-- Ground Target Reticle -->
          <ellipse cx="20" cy="50" rx="8" ry="2.5" fill="none" stroke="${reticleColor}" stroke-width="1.2" opacity="0.6"/>
          <ellipse cx="20" cy="50" rx="3" ry="1.2" fill="${reticleColor}"/>

          <!-- Needle Pin Body -->
          <path d="M20 48C20 48 35 28 35 17.5C35 9.21573 28.2843 2.5 20 2.5C11.7157 2.5 5 9.21573 5 17.5C5 28 20 48 20 48Z" fill="url(#precisionPinGrad_${isPickup ? 'p' : 'd'})" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>

          <!-- Target Bullseye Core -->
          <circle cx="20" cy="17.5" r="6.5" fill="#FFFFFF"/>
          <circle cx="20" cy="17.5" r="3" fill="${color1}"/>
        </svg>
      </div>
    `,
    iconSize: [40, 52],
    iconAnchor: [20, 50],
    popupAnchor: [0, -50],
  })
}

/**
 * Child component to handle map click events
 */
const MapEventsBridge: React.FC<{
  onMapClick: (lat: number, lng: number) => void
}> = ({ onMapClick }) => {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

/**
 * Controls map sizing, initial zoom centering, and smooth flying animations
 */
const MapController: React.FC<{
  flyTarget: [number, number] | null
  zoom: number
}> = ({ flyTarget, zoom }) => {
  const map = useMap()

  useEffect(() => {
    const handleResize = () => {
      try {
        map.invalidateSize()
      } catch {
        // Safe fallback in test environments
      }
    }

    handleResize()
    const t1 = setTimeout(handleResize, 50)
    const t2 = setTimeout(handleResize, 150)
    const t3 = setTimeout(handleResize, 350)

    window.addEventListener('resize', handleResize)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      window.removeEventListener('resize', handleResize)
    }
  }, [map])

  useEffect(() => {
    if (flyTarget) {
      try {
        map.invalidateSize()
        map.flyTo(flyTarget, zoom, { duration: 0.9 })
      } catch {
        // Safe fallback in test environments
      }
    }
  }, [flyTarget, zoom, map])

  return null
}

const LocationPickerModalContent: React.FC<Omit<LocationPickerModalProps, 'isOpen'>> = ({
  onClose,
  title,
  pointType,
  currentAddress,
  initialCoords,
  onConfirm,
}) => {
  const [coords, setCoords] = useState<[number, number]>(() =>
    initialCoords && initialCoords.lat && initialCoords.lng
      ? [initialCoords.lat, initialCoords.lng]
      : DEFAULT_CENTER
  )
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null)
  const [address, setAddress] = useState<string>(() => currentAddress || '')
  const [searchQuery, setSearchQuery] = useState<string>(() => currentAddress || '')
  const [suggestions, setSuggestions] = useState<GeocodingResult[]>(POPULAR_CORPORATE_HUBS)
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false)
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const streetZoomLevel = 15

  const [isUserInput, setIsUserInput] = useState(false)
  const isUserInputRef = useRef(false)
  const lastSearchedRef = useRef<string>(currentAddress?.trim() || '')
  const searchAbortRef = useRef<AbortController | null>(null)
  const reverseAbortRef = useRef<AbortController | null>(null)
  const inputContainerRef = useRef<HTMLDivElement>(null)

  const debouncedSearchQuery = useDebounce(searchQuery, SEARCH_DEBOUNCE_DELAY_MS)

  // Click outside listener for dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputContainerRef.current && !inputContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Debounced search for suggestions
  useEffect(() => {
    if (!isUserInputRef.current) return

    const trimmed = debouncedSearchQuery.trim()
    if (!trimmed || trimmed.length < 2) {
      lastSearchedRef.current = ''
      return
    }

    if (trimmed.toLowerCase() === lastSearchedRef.current.toLowerCase()) {
      return
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort()
    }
    const controller = new AbortController()
    searchAbortRef.current = controller

    lastSearchedRef.current = trimmed
    setIsLoadingSuggestions(true)

    let isSubscribed = true

    searchLocationsApi(trimmed, controller.signal)
      .then((results) => {
        if (isSubscribed) {
          setSuggestions(results)
          setIsLoadingSuggestions(false)
        }
      })
      .catch((err: unknown) => {
        if (isSubscribed && err instanceof Error && err.name !== 'AbortError') {
          setIsLoadingSuggestions(false)
        }
      })

    return () => {
      isSubscribed = false
      controller.abort()
    }
  }, [debouncedSearchQuery])

  // Selecting a suggestion
  const handleSelectSuggestion = async (item: GeocodingResult) => {
    setIsUserInput(false)
    isUserInputRef.current = false
    setAddress(item.displayName)
    setSearchQuery(item.displayName)
    lastSearchedRef.current = item.displayName.trim()
    setIsDropdownOpen(false)

    if (item.lat !== 0 && item.lng !== 0) {
      const targetCoord: [number, number] = [item.lat, item.lng]
      setCoords(targetCoord)
      setFlyTarget(targetCoord)
      return
    }

    setIsReverseGeocoding(true)
    try {
      const result = await getPlaceCoordinatesApi(item.placeId, item.displayName)
      if (result) {
        const targetCoord: [number, number] = [result.lat, result.lng]
        setCoords(targetCoord)
        setFlyTarget(targetCoord)
        if (result.address) {
          setAddress(result.address)
          setSearchQuery(result.address)
          lastSearchedRef.current = result.address.trim()
        }
      }
    } finally {
      setIsReverseGeocoding(false)
    }
  }

  // Pinpointing coordinates on map click or marker drag
  const handlePinpointCoordinates = useCallback(async (lat: number, lng: number) => {
    setIsUserInput(false)
    isUserInputRef.current = false
    setCoords([lat, lng])
    setFlyTarget(null)
    setIsDropdownOpen(false)

    const instantLabel = `Pinpointed Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
    setSearchQuery(instantLabel)
    setAddress(instantLabel)
    lastSearchedRef.current = instantLabel

    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort()
    }
    const controller = new AbortController()
    reverseAbortRef.current = controller

    setIsReverseGeocoding(true)
    try {
      const resolved = await reverseGeocodeApi(lat, lng, controller.signal)
      if (resolved) {
        setAddress(resolved)
        setSearchQuery(resolved)
        lastSearchedRef.current = resolved.trim()
      }
    } catch {
      // Abort is expected during fast drag
    } finally {
      if (reverseAbortRef.current === controller) {
        setIsReverseGeocoding(false)
      }
    }
  }, [])

  // Browser geolocation
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsUserInput(false)
        isUserInputRef.current = false
        const target: [number, number] = [pos.coords.latitude, pos.coords.longitude]
        setCoords(target)
        setFlyTarget(target)
        handlePinpointCoordinates(pos.coords.latitude, pos.coords.longitude)
      },
      () => {
        alert('Unable to retrieve GPS location. Please check browser permissions.')
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  const isDebouncing =
    isUserInput &&
    searchQuery.trim().length >= 2 &&
    searchQuery.trim() !== debouncedSearchQuery.trim()
  const showLoadingSuggestions = isLoadingSuggestions || isDebouncing

  const handleConfirm = () => {
    if (isReverseGeocoding) return

    const finalAddress =
      address.trim() ||
      searchQuery.trim() ||
      `Selected Location (${coords[0].toFixed(4)}, ${coords[1].toFixed(4)})`

    onConfirm({
      address: finalAddress,
      lat: coords[0],
      lng: coords[1],
    })
    onClose()
  }

  const isPickup = pointType === 'pickup'
  const trimmed = debouncedSearchQuery.trim()
  const displaySuggestions =
    !isUserInput || !trimmed || trimmed.length < 2
      ? POPULAR_CORPORATE_HUBS
      : suggestions

  return (
    <div className="location-picker-overlay">
      <div
        className="location-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-modal-title"
      >
        {/* 1. Modal Header */}
        <div className="location-picker-header">
          <div className="location-picker-header-left">
            <div className="location-picker-badge">
              <MapPin size={16} />
            </div>
            <div className="location-picker-title-group">
              <h3 id="location-modal-title" className="location-picker-title">
                {title}
              </h3>
              <p className="location-picker-subtitle">
                Search place name, select suggestions, or click anywhere on the map to pinpoint
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="location-picker-close-btn"
            aria-label="Close location picker"
          >
            <X size={15} />
          </button>
        </div>

        {/* 2. Search & Locate Bar */}
        <div className="location-picker-search-bar" ref={inputContainerRef}>
          <div className="location-picker-search-row">
            <div className="location-picker-input-container">
              <Search size={14} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setIsUserInput(true)
                  isUserInputRef.current = true
                  setSearchQuery(e.target.value)
                  setIsDropdownOpen(true)
                }}
                onFocus={() => setIsDropdownOpen(true)}
                placeholder="Search street, landmark, area, or city..."
                className="location-picker-input"
              />
              {showLoadingSuggestions && (
                <Loader2 size={14} className="text-primary animate-spin shrink-0" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setIsUserInput(false)
                    isUserInputRef.current = false
                    setSearchQuery('')
                    setSuggestions(POPULAR_CORPORATE_HUBS)
                    lastSearchedRef.current = ''
                  }}
                  className="location-picker-clear-btn"
                  aria-label="Clear search query"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Current GPS Locate Button */}
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="location-picker-gps-btn"
              title="Locate Current Device GPS Position"
            >
              <Navigation size={13} className="text-primary" />
              <span>Current GPS</span>
            </button>
          </div>

          {/* Autocomplete Suggestions Dropdown */}
          {isDropdownOpen && displaySuggestions.length > 0 && (
            <div className="location-picker-dropdown">
              <div className="location-picker-dropdown-header">
                <span>{searchQuery ? 'Search Suggestions' : 'Popular Suggestions'}</span>
                <span>{displaySuggestions.length} results</span>
              </div>
              {displaySuggestions.map((item) => (
                <button
                  key={`${item.lat}-${item.lng}-${item.displayName}`}
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="location-picker-dropdown-item"
                >
                  <MapPin size={14} className="text-primary shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="location-picker-dropdown-item-title">
                      {item.shortName}
                    </div>
                    <div className="location-picker-dropdown-item-subtitle">
                      {item.displayName}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. Interactive Map Canvas */}
        <div className="location-picker-map-wrap" data-testid="leaflet-map-container">
          <MapContainer
            center={coords}
            zoom={streetZoomLevel}
            scrollWheelZoom={true}
            style={{ width: '100%', height: '100%', minHeight: '240px' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
            />

            <MapEventsBridge onMapClick={handlePinpointCoordinates} />

            <MapController flyTarget={flyTarget} zoom={streetZoomLevel} />

            <Marker
              position={coords}
              icon={createPinIcon(isPickup)}
              draggable={true}
              eventHandlers={{
                dragstart: () => {
                  setIsReverseGeocoding(true)
                },
                drag: (e) => {
                  setIsReverseGeocoding(true)
                  const m = e.target
                  const latLng = m.getLatLng()
                  setCoords([latLng.lat, latLng.lng])
                  const liveLabel = `Pinpointed Location (${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)})`
                  setSearchQuery(liveLabel)
                  setAddress(liveLabel)
                },
                dragend: (e) => {
                  const m = e.target
                  const latLng = m.getLatLng()
                  handlePinpointCoordinates(latLng.lat, latLng.lng)
                },
              }}
            />
          </MapContainer>

          {/* Floating Instructions Pill */}
          <div className="location-picker-hint-pill">
            <Compass size={14} className="text-primary animate-spin" style={{ animationDuration: '8s' }} />
            <span>Click map or drag pin to pinpoint location</span>
          </div>

          {/* Reverse Geocoding Indicator */}
          {isReverseGeocoding && (
            <div className="location-picker-reverse-pill">
              <Loader2 size={13} className="animate-spin text-purple-300" />
              <span>Updating address from pin...</span>
            </div>
          )}
        </div>

        {/* 4. Location Details & Confirmation Footer */}
        <div className="location-picker-footer">
          <div className="location-picker-footer-info">
            <span className="location-picker-tag">
              {isPickup ? 'Pickup Location' : 'Drop Location'}
            </span>
            <div className="location-picker-address-display" title={address}>
              <MapPin size={14} className="text-primary shrink-0" />
              <span className="truncate">{address || searchQuery || 'Pinpointed on Map'}</span>
            </div>
          </div>

          <div className="location-picker-footer-actions">
            <button
              type="button"
              onClick={onClose}
              className="location-picker-btn-cancel"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isReverseGeocoding}
              className={`location-picker-btn-confirm ${isReverseGeocoding ? 'is-disabled' : ''}`}
            >
              {isReverseGeocoding ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Updating Address...</span>
                </>
              ) : (
                <>
                  <Check size={14} />
                  <span>Confirm Location</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = (props) => {
  if (!props.isOpen) return null
  return <LocationPickerModalContent {...props} />
}
