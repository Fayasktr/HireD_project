import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  useMap as useGoogleMap,
} from '@vis.gl/react-google-maps';
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Search,
  MapPin,
  X,
  Check,
  Navigation,
  Compass,
  Loader2,
} from 'lucide-react';
import {
  searchLocationsApi,
  reverseGeocodeApi,
  type GeocodingResult,
  POPULAR_CORPORATE_HUBS,
} from '../../services/geocodingService';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_MAP_ID,
  GMP_INTERNAL_USAGE_ATTRIBUTION_ID,
} from '../../config/maps';

export interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  pointType: 'pickup' | 'destination';
  currentAddress: string;
  initialCoords?: { lat: number; lng: number };
  onConfirm: (location: { address: string; lat: number; lng: number }) => void;
}

// Default center: Bengaluru (MG Road corporate district)
const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];

/**
 * High-Precision Map Pinpoint with Ground Target Reticle.
 * Features:
 * 1. Ground Target System: Outer reticle ellipse and ground focal point landing at (20, 50).
 * 2. Precision Tapered Needle Pin: Elegant floating teardrop with sharp tip pointing directly at ground focal point.
 * 3. Unified Positive Brand Styling: Royal Indigo & Electric Blue gradient (#4F46E5 -> #2563EB) with NO aggressive red.
 */
const createPinIcon = () => {
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `
      <div style="width: 40px; height: 52px; position: relative; cursor: grab;">
        <svg width="40" height="52" viewBox="0 0 40 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 10px rgba(65, 73, 245, 0.35));">
          <defs>
            <linearGradient id="precisionPinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#4F46E5"/>
              <stop offset="100%" stop-color="#2563EB"/>
            </linearGradient>
          </defs>

          <!-- 1. Ground Target Reticle (Directly on ground coordinates) -->
          <ellipse cx="20" cy="50" rx="8" ry="2.5" fill="none" stroke="#4149F5" stroke-width="1.2" opacity="0.6"/>
          <ellipse cx="20" cy="50" rx="3" ry="1.2" fill="#4149F5"/>

          <!-- 2. Needle Pin Body with sharp tip descending to (20, 48) -->
          <path d="M20 48C20 48 35 28 35 17.5C35 9.21573 28.2843 2.5 20 2.5C11.7157 2.5 5 9.21573 5 17.5C5 28 20 48 20 48Z" fill="url(#precisionPinGrad)" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>

          <!-- 3. Target Bullseye Core -->
          <circle cx="20" cy="17.5" r="6.5" fill="#FFFFFF"/>
          <circle cx="20" cy="17.5" r="3" fill="#2563EB"/>
        </svg>
      </div>
    `,
    iconSize: [40, 52],
    iconAnchor: [20, 50],
    popupAnchor: [0, -50],
  });
};

/**
 * Child component to handle map click events
 */
const MapEventsBridge: React.FC<{
  onMapClick: (lat: number, lng: number) => void;
}> = ({ onMapClick }) => {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

/**
 * Controls map sizing, initial zoom centering, and smooth flying animations
 */
const MapController: React.FC<{
  flyTarget: [number, number] | null;
  zoom: number;
}> = ({ flyTarget, zoom }) => {
  const map = useMap();

  // Invalidate container size on modal mount and guarantee high-detail street level zoom
  useEffect(() => {
    const handleResize = () => {
      map.invalidateSize();
    };

    handleResize();
    const t1 = setTimeout(handleResize, 50);
    const t2 = setTimeout(handleResize, 150);
    const t3 = setTimeout(handleResize, 350);

    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);

  // When user selects a search suggestion or clicks GPS
  useEffect(() => {
    if (flyTarget) {
      map.invalidateSize();
      map.flyTo(flyTarget, zoom, { duration: 0.9 });
    }
  }, [flyTarget, zoom, map]);

  return null;
};

/**
 * Camera controller for Google Maps view
 */
const GoogleMapController: React.FC<{
  flyTarget: [number, number] | null;
  zoom: number;
}> = ({ flyTarget, zoom }) => {
  const map = useGoogleMap();

  useEffect(() => {
    if (flyTarget && map) {
      map.panTo({ lat: flyTarget[0], lng: flyTarget[1] });
      map.setZoom(zoom);
    }
  }, [flyTarget, zoom, map]);

  return null;
};

const LocationPickerModalContent: React.FC<Omit<LocationPickerModalProps, 'isOpen'>> = ({
  onClose,
  title,
  pointType,
  currentAddress,
  initialCoords,
  onConfirm,
}) => {
  const [coords, setCoords] = useState<[number, number]>(() =>
    initialCoords ? [initialCoords.lat, initialCoords.lng] : DEFAULT_CENTER
  );
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [address, setAddress] = useState<string>(() => currentAddress || '');
  const [searchQuery, setSearchQuery] = useState<string>(() => currentAddress || '');
  const [suggestions, setSuggestions] = useState<GeocodingResult[]>(POPULAR_CORPORATE_HUBS);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const streetZoomLevel = 16;

  const searchAbortRef = useRef<AbortController | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);

  // Click outside listener for search suggestions dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputContainerRef.current && !inputContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced geocoding search for suggestions
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      const resetTimer = setTimeout(() => {
        setSuggestions(POPULAR_CORPORATE_HUBS);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;

    const timer = setTimeout(async () => {
      setIsLoadingSuggestions(true);
      try {
        const results = await searchLocationsApi(searchQuery, controller.signal);
        setSuggestions(results);
        setIsLoadingSuggestions(false);
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setIsLoadingSuggestions(false);
        }
      }
    }, 320); // 320ms debounce

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Handle user selecting an autocomplete suggestion
  const handleSelectSuggestion = (item: GeocodingResult) => {
    const targetCoord: [number, number] = [item.lat, item.lng];
    setCoords(targetCoord);
    setFlyTarget(targetCoord);
    setAddress(item.displayName);
    setSearchQuery(item.displayName);
    setIsDropdownOpen(false);
  };

  // Handle user clicking on the map or dragging marker
  const handlePinpointCoordinates = useCallback(async (lat: number, lng: number) => {
    setCoords([lat, lng]);

    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
    }
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    setIsReverseGeocoding(true);
    try {
      const resolvedAddress = await reverseGeocodeApi(lat, lng, controller.signal);
      setAddress(resolvedAddress);
      setSearchQuery(resolvedAddress);
      setIsReverseGeocoding(false);
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setIsReverseGeocoding(false);
      }
    }
  }, []);

  // Use current browser geolocation
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const target: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setCoords(target);
        setFlyTarget(target);
        handlePinpointCoordinates(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        alert('Unable to retrieve current GPS location. Please check browser permissions.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleConfirm = () => {
    onConfirm({
      address: address.trim() || searchQuery.trim() || `${pointType === 'pickup' ? 'Pickup' : 'Drop'} Location`,
      lat: coords[0],
      lng: coords[1],
    });
    onClose();
  };

  const isPickup = pointType === 'pickup';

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
              <MapPin size={20} />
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
            <X size={18} />
          </button>
        </div>

        {/* 2. Search & Locate Bar */}
        <div className="location-picker-search-bar" ref={inputContainerRef}>
          <div className="location-picker-search-row">
            <div className="location-picker-input-container">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsDropdownOpen(true);
                }}
                onFocus={() => setIsDropdownOpen(true)}
                placeholder="Search street, landmark, area, or city..."
                className="location-picker-input"
              />
              {isLoadingSuggestions && (
                <Loader2 size={16} className="text-indigo-600 animate-spin shrink-0" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSuggestions(POPULAR_CORPORATE_HUBS);
                  }}
                  className="location-picker-clear-btn"
                  aria-label="Clear search query"
                >
                  <X size={14} />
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
              <Navigation size={14} className="text-indigo-600" />
              <span>Current GPS</span>
            </button>
          </div>

          {/* Autocomplete Suggestions Dropdown */}
          {isDropdownOpen && suggestions.length > 0 && (
            <div className="location-picker-dropdown">
              <div className="location-picker-dropdown-header">
                <span>{searchQuery ? 'Search Suggestions' : 'Popular Suggestions'}</span>
                <span>{suggestions.length} results</span>
              </div>
              {suggestions.map((item) => (
                <button
                  key={`${item.lat}-${item.lng}-${item.displayName}`}
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="location-picker-dropdown-item"
                >
                  <MapPin
                    size={16}
                    className="text-indigo-500 shrink-0"
                  />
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

        {/* 3. Interactive Map Canvas (Google Maps Platform or Leaflet Fallback) */}
        <div className="location-picker-map-wrap">
          {GOOGLE_MAPS_API_KEY ? (
            <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['places', 'marker', 'geometry']}>
              <GoogleMap
                mapId={GOOGLE_MAPS_MAP_ID}
                defaultCenter={{ lat: coords[0], lng: coords[1] }}
                center={{ lat: coords[0], lng: coords[1] }}
                defaultZoom={streetZoomLevel}
                internalUsageAttributionIds={[GMP_INTERNAL_USAGE_ATTRIBUTION_ID]}
                style={{ width: '100%', height: '100%', minHeight: '400px' }}
                gestureHandling="greedy"
                onClick={(e) => {
                  if (e.detail.latLng) {
                    handlePinpointCoordinates(e.detail.latLng.lat, e.detail.latLng.lng);
                  }
                }}
              >
                <GoogleMapController flyTarget={flyTarget} zoom={streetZoomLevel} />
                <AdvancedMarker
                  position={{ lat: coords[0], lng: coords[1] }}
                  draggable={true}
                  onDragEnd={(e) => {
                    if (e.latLng) {
                      handlePinpointCoordinates(e.latLng.lat(), e.latLng.lng());
                    }
                  }}
                  title="Selected Location Pinpoint"
                >
                  <div style={{ width: 40, height: 52, position: 'relative', cursor: 'grab' }}>
                    <svg
                      width="40"
                      height="52"
                      viewBox="0 0 40 52"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      style={{ filter: 'drop-shadow(0 4px 10px rgba(65, 73, 245, 0.35))' }}
                    >
                      <defs>
                        <linearGradient id="gmapPrecisionPinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#4F46E5" />
                          <stop offset="100%" stopColor="#2563EB" />
                        </linearGradient>
                      </defs>
                      <ellipse cx="20" cy="50" rx="8" ry="2.5" fill="none" stroke="#4149F5" strokeWidth="1.2" opacity="0.6" />
                      <ellipse cx="20" cy="50" rx="3" ry="1.2" fill="#4149F5" />
                      <path
                        d="M20 48C20 48 35 28 35 17.5C35 9.21573 28.2843 2.5 20 2.5C11.7157 2.5 5 9.21573 5 17.5C5 28 20 48 20 48Z"
                        fill="url(#gmapPrecisionPinGrad)"
                        stroke="#FFFFFF"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      <circle cx="20" cy="17.5" r="6.5" fill="#FFFFFF" />
                      <circle cx="20" cy="17.5" r="3" fill="#2563EB" />
                    </svg>
                  </div>
                </AdvancedMarker>
              </GoogleMap>
            </APIProvider>
          ) : (
            <MapContainer
              center={coords}
              zoom={streetZoomLevel}
              scrollWheelZoom={true}
              style={{ width: '100%', height: '100%', minHeight: '400px' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/" target="_blank" rel="noreferrer">Humanitarian OpenStreetMap Team</a>'
                url="https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png"
                maxZoom={19}
              />

              <MapEventsBridge onMapClick={handlePinpointCoordinates} />

              <MapController flyTarget={flyTarget} zoom={streetZoomLevel} />

              <Marker
                position={coords}
                icon={createPinIcon()}
                draggable={true}
                eventHandlers={{
                  dragend: (e) => {
                    const marker = e.target;
                    const latLng = marker.getLatLng();
                    handlePinpointCoordinates(latLng.lat, latLng.lng);
                  },
                }}
              />
            </MapContainer>
          )}

          {/* Floating Instructions Pill */}
          <div className="location-picker-hint-pill">
            <Compass size={14} className="text-indigo-600 animate-spin" style={{ animationDuration: '8s' }} />
            <span>Click map or drag pin to pinpoint location</span>
          </div>

          {/* Reverse Geocoding Indicator */}
          {isReverseGeocoding && (
            <div className="location-picker-reverse-pill">
              <Loader2 size={13} className="animate-spin text-indigo-400" />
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
              <MapPin size={15} className="text-indigo-600 shrink-0" />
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
              className="location-picker-btn-confirm"
            >
              <Check size={15} />
              <span>Confirm Location</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LocationPickerModal: React.FC<LocationPickerModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <LocationPickerModalContent {...props} />;
};
