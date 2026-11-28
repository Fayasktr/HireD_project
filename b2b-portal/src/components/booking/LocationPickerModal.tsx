import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  useMap as useGoogleMap,
  useAdvancedMarkerRef,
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
import './booking.css';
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
  getPlaceCoordinatesApi,
  type GeocodingResult,
  POPULAR_CORPORATE_HUBS,
} from '../../services/geocodingService';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_MAP_ID,
  GMP_INTERNAL_USAGE_ATTRIBUTION_ID,
} from '../../config/maps';
import { useDebounce } from '../../hooks';

const SEARCH_DEBOUNCE_DELAY_MS = 350;

export interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  pointType: 'pickup' | 'destination';
  currentAddress: string;
  initialCoords?: { lat: number; lng: number };
  onConfirm: (location: { address: string; shortName?: string; lat: number; lng: number }) => void;
}

// Default center: Ernakulam Central (Kochi)
const DEFAULT_CENTER: [number, number] = [9.9816, 76.2999];

/**
 * High-Precision Map Pinpoint with Ground Target Reticle.
 * Features:
 * 1. Ground Target System: Outer reticle ellipse and ground focal point landing at (20, 50).
 * 2. Precision Tapered Needle Pin: Elegant floating teardrop with sharp tip pointing directly at ground focal point.
 * 3. Unified Positive Brand Styling: Royal Violet gradient (#6F2794 -> #9D4EDD) with NO aggressive red.
 */
const createPinIcon = () => {
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `
      <div style="width: 40px; height: 52px; position: relative; cursor: grab;">
        <svg width="40" height="52" viewBox="0 0 40 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 10px rgba(111, 39, 148, 0.35));">
          <defs>
            <linearGradient id="precisionPinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#6F2794"/>
              <stop offset="100%" stop-color="#9D4EDD"/>
            </linearGradient>
          </defs>

          <!-- 1. Ground Target Reticle (Directly on ground coordinates) -->
          <ellipse cx="20" cy="50" rx="8" ry="2.5" fill="none" stroke="#6F2794" stroke-width="1.2" opacity="0.6"/>
          <ellipse cx="20" cy="50" rx="3" ry="1.2" fill="#6F2794"/>

          <!-- 2. Needle Pin Body with sharp tip descending to (20, 48) -->
          <path d="M20 48C20 48 35 28 35 17.5C35 9.21573 28.2843 2.5 20 2.5C11.7157 2.5 5 9.21573 5 17.5C5 28 20 48 20 48Z" fill="url(#precisionPinGrad)" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>

          <!-- 3. Target Bullseye Core -->
          <circle cx="20" cy="17.5" r="6.5" fill="#FFFFFF"/>
          <circle cx="20" cy="17.5" r="3" fill="#6F2794"/>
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

export interface CameraFlyTarget {
  lat: number;
  lng: number;
  zoom?: number;
  timestamp: number;
}

/**
 * Single Responsibility Principle (SRP):
 * Cubic ease-in-out easing curve for natural camera acceleration and deceleration.
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Controls map sizing, initial zoom centering, and smooth flying animations (Leaflet fallback)
 */
const MapController: React.FC<{
  flyTarget: CameraFlyTarget | null;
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
      map.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom ?? zoom, {
        duration: 1.1,
        easeLinearity: 0.25,
      });
    }
  }, [flyTarget, zoom, map]);

  return null;
};

/**
 * Camera controller for Google Maps view.
 * Single Responsibility Principle (SRP): Coordinates smooth camera flying animations
 * with cubic ease-in-out curve, dynamic flight arc, and cancellation management.
 */
const GoogleMapController: React.FC<{
  flyTarget: CameraFlyTarget | null;
  zoom: number;
}> = ({ flyTarget, zoom }) => {
  const map = useGoogleMap();
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!map || !flyTarget) return;

    // Cancel any running animation to prevent conflicts (Open/Closed & SRP)
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    const currentCenter = map.getCenter();
    if (!currentCenter) {
      // Map not yet initialized: set immediate center
      map.setCenter({ lat: flyTarget.lat, lng: flyTarget.lng });
      map.setZoom(flyTarget.zoom ?? zoom);
      return;
    }

    const startLat = currentCenter.lat();
    const startLng = currentCenter.lng();
    const targetLat = flyTarget.lat;
    const targetLng = flyTarget.lng;
    const targetZoom = flyTarget.zoom ?? zoom;
    const currentZoom = map.getZoom() ?? targetZoom;

    const dLat = targetLat - startLat;
    const dLng = targetLng - startLng;
    const distance = Math.hypot(dLat, dLng);

    // If movement is negligible (under ~3 meters), pan directly
    if (distance < 0.00003) {
      if (typeof map.panTo === 'function') {
        map.panTo({ lat: targetLat, lng: targetLng });
      } else {
        map.setCenter({ lat: targetLat, lng: targetLng });
      }
      if (map.getZoom() !== targetZoom) {
        map.setZoom(targetZoom);
      }
      return;
    }

    // Adaptive duration: 750ms for local adjustments, 1100ms for larger pans
    const duration = distance < 0.04 ? 750 : 1100;
    const startTime = performance.now();

    // Subtle zoom dip for distant flights creates a cinematic, fluid fly-over experience
    const shouldZoomArc = distance >= 0.015;
    const zoomDip = shouldZoomArc ? Math.min(3, Math.max(1, Math.log2(distance * 80 + 1))) : 0;
    const minZoom = Math.max(9, Math.min(currentZoom, targetZoom) - zoomDip);

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeInOutCubic(progress);

      const curLat = startLat + dLat * eased;
      const curLng = startLng + dLng * eased;

      let curZoom = targetZoom;
      if (shouldZoomArc) {
        const flightFactor = Math.sin(Math.PI * progress);
        const baselineZoom = currentZoom + (targetZoom - currentZoom) * progress;
        curZoom = baselineZoom - (currentZoom - minZoom) * flightFactor;
      }

      if (typeof map.moveCamera === 'function') {
        map.moveCamera({
          center: { lat: curLat, lng: curLng },
          zoom: Math.round(curZoom * 10) / 10,
        });
      } else {
        map.setCenter({ lat: curLat, lng: curLng });
        if (Math.abs((map.getZoom() ?? 0) - curZoom) >= 0.5) {
          map.setZoom(Math.round(curZoom));
        }
      }

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(step);
      } else {
        animationFrameRef.current = null;
        if (typeof map.panTo === 'function') {
          map.panTo({ lat: targetLat, lng: targetLng });
        } else {
          map.setCenter({ lat: targetLat, lng: targetLng });
        }
        if (map.getZoom() !== targetZoom) {
          map.setZoom(targetZoom);
        }
      }
    };

    animationFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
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
  const [markerRef, marker] = useAdvancedMarkerRef();
  const streetZoomLevel = 16;
  const [coords, setCoords] = useState<[number, number]>(() =>
    initialCoords ? [initialCoords.lat, initialCoords.lng] : DEFAULT_CENTER
  );
  const [flyTarget, setFlyTarget] = useState<CameraFlyTarget | null>(() =>
    initialCoords
      ? {
          lat: initialCoords.lat,
          lng: initialCoords.lng,
          zoom: streetZoomLevel,
          timestamp: Date.now(),
        }
      : null
  );
  const [address, setAddress] = useState<string>(() => currentAddress || '');
  const [searchQuery, setSearchQuery] = useState<string>(() => currentAddress || '');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [isLocatingGPS, setIsLocatingGPS] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hasSelectedLocation, setHasSelectedLocation] = useState<boolean>(() =>
    Boolean(initialCoords)
  );

  // Track if search query changes were initiated by manual user typing
  const [isUserInput, setIsUserInput] = useState(false);
  const isUserInputRef = useRef(false);
  const lastSearchedRef = useRef<string>(currentAddress?.trim() || '');
  const searchAbortRef = useRef<AbortController | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);

  // Debounced search query (350 ms, adhering to the 300 to 400 ms debounce specification)
  const debouncedSearchQuery = useDebounce(searchQuery, SEARCH_DEBOUNCE_DELAY_MS);

  // Derive displayed suggestions: show corporate hubs if no active query, otherwise search results
  const isQueryActive = isUserInput && debouncedSearchQuery.trim().length >= 2;
  const suggestions = isQueryActive ? searchResults : POPULAR_CORPORATE_HUBS;

  // Synchronize when initialCoords or currentAddress change from props without clobbering active pin
  const prevCurrentAddressRef = useRef(currentAddress);
  useEffect(() => {
    if (currentAddress && currentAddress !== prevCurrentAddressRef.current) {
      prevCurrentAddressRef.current = currentAddress;
      setIsUserInput(false);
      isUserInputRef.current = false;
      setAddress(currentAddress);
      setSearchQuery(currentAddress);
      lastSearchedRef.current = currentAddress.trim();
    }
  }, [currentAddress]);

  const prevCoordsRef = useRef(initialCoords);
  useEffect(() => {
    if (
      initialCoords?.lat &&
      initialCoords?.lng &&
      (initialCoords.lat !== prevCoordsRef.current?.lat || initialCoords.lng !== prevCoordsRef.current?.lng)
    ) {
      prevCoordsRef.current = initialCoords;
      setCoords([initialCoords.lat, initialCoords.lng]);
      setFlyTarget({
        lat: initialCoords.lat,
        lng: initialCoords.lng,
        zoom: streetZoomLevel,
        timestamp: Date.now(),
      });
    }
  }, [initialCoords]);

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

  // Debounced geocoding search for suggestions (300 to 400ms debounce to prevent API rate limiting)
  useEffect(() => {
    // Only search if user typed the query (ignore programmatic address syncs/pin movements)
    if (!isUserInputRef.current) {
      return;
    }

    const trimmed = debouncedSearchQuery.trim();

    if (!trimmed || trimmed.length < 2) {
      lastSearchedRef.current = '';
      return;
    }

    // Skip if query hasn't changed from the last resolved search
    if (trimmed.toLowerCase() === lastSearchedRef.current.toLowerCase()) {
      return;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;

    lastSearchedRef.current = trimmed;
    setIsLoadingSuggestions(true);

    let isSubscribed = true;

    searchLocationsApi(trimmed, controller.signal)
      .then((results) => {
        if (isSubscribed) {
          setSearchResults(results);
          setIsLoadingSuggestions(false);
        }
      })
      .catch((err: unknown) => {
        if (isSubscribed && err instanceof Error && err.name !== 'AbortError') {
          setIsLoadingSuggestions(false);
        }
      });

    return () => {
      isSubscribed = false;
      controller.abort();
    };
  }, [debouncedSearchQuery]);

  // Handle user selecting an autocomplete suggestion
  const handleSelectSuggestion = useCallback(
    async (item: GeocodingResult) => {
      setIsUserInput(false);
      isUserInputRef.current = false;
      setAddress(item.displayName);
      setSearchQuery(item.displayName);
      lastSearchedRef.current = item.displayName.trim();
      setIsDropdownOpen(false);

      // If coordinates are already present (e.g. corporate hubs or geocoded results)
      if (item.lat !== 0 && item.lng !== 0) {
        setCoords([item.lat, item.lng]);
        setHasSelectedLocation(true);
        setFlyTarget({
          lat: item.lat,
          lng: item.lng,
          zoom: streetZoomLevel,
          timestamp: Date.now(),
        });
        return;
      }

      // Lazily resolve coordinates for ONLY the single place the user selected (1 API request)
      setIsReverseGeocoding(true);
      try {
        const placeInstance = typeof item.toPlace === 'function' ? item.toPlace() : undefined;
        const result = await getPlaceCoordinatesApi(item.placeId, item.displayName, placeInstance);
        if (result) {
          setCoords([result.lat, result.lng]);
          setHasSelectedLocation(true);
          setFlyTarget({
            lat: result.lat,
            lng: result.lng,
            zoom: streetZoomLevel,
            timestamp: Date.now(),
          });
          if (result.address) {
            setAddress(result.address);
            setSearchQuery(result.address);
            lastSearchedRef.current = result.address.trim();
          }
        }
      } finally {
        setIsReverseGeocoding(false);
      }
    },
    [streetZoomLevel]
  );

  // Handle user clicking on the map or dragging marker
  const handlePinpointCoordinates = useCallback(
    async (lat: number, lng: number, placeId?: string | null, shouldResetFlyTarget = true) => {
      setIsUserInput(false);
      isUserInputRef.current = false;
      setCoords([lat, lng]);
      setHasSelectedLocation(true);
      if (shouldResetFlyTarget) {
        setFlyTarget(null);
      }
      setIsDropdownOpen(false);

      // Provide immediate visual feedback in the input field above and the footer address
      const instantLabel = `Pinpointed Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      setSearchQuery(instantLabel);
      setAddress(instantLabel);
      lastSearchedRef.current = instantLabel;

      if (reverseAbortRef.current) {
        reverseAbortRef.current.abort();
      }
      const controller = new AbortController();
      reverseAbortRef.current = controller;

      setIsReverseGeocoding(true);
      try {
        const resolvedAddress = await reverseGeocodeApi(lat, lng, controller.signal, placeId);
        if (resolvedAddress) {
          setAddress(resolvedAddress);
          setSearchQuery(resolvedAddress);
          lastSearchedRef.current = resolvedAddress.trim();
        }
      } catch {
        // AbortError is normal when rapidly pinpointing or dragging
      } finally {
        if (reverseAbortRef.current === controller) {
          setIsReverseGeocoding(false);
        }
      }
    },
    []
  );

  // Use current browser geolocation with smooth camera fly animation
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocatingGPS(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocatingGPS(false);
        setIsUserInput(false);
        isUserInputRef.current = false;
        const targetLat = pos.coords.latitude;
        const targetLng = pos.coords.longitude;
        setCoords([targetLat, targetLng]);
        setFlyTarget({
          lat: targetLat,
          lng: targetLng,
          zoom: streetZoomLevel,
          timestamp: Date.now(),
        });
        handlePinpointCoordinates(targetLat, targetLng, null, false);
      },
      (err) => {
        setIsLocatingGPS(false);
        console.warn('[LocationPickerModal] GPS error:', err);
        alert('Unable to retrieve current GPS location. Please check browser permissions.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const isDebouncing =
    isUserInput &&
    searchQuery.trim().length >= 2 &&
    searchQuery.trim() !== debouncedSearchQuery.trim();
  const showLoadingSuggestions = isLoadingSuggestions || isDebouncing;

  const handleConfirm = () => {
    if (!hasSelectedLocation || isReverseGeocoding) return;

    const finalAddress =
      address.trim() ||
      `Selected Location (${coords[0].toFixed(4)}, ${coords[1].toFixed(4)})`;

    const firstToken = finalAddress.split(',')[0]?.replace(/\b\d{6}\b/g, '').trim();
    const shortName = firstToken && !/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4}$/i.test(firstToken)
      ? firstToken
      : undefined;

    onConfirm({
      address: finalAddress,
      ...(shortName ? { shortName } : {}),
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
                  setIsUserInput(true);
                  isUserInputRef.current = true;
                  setHasSelectedLocation(false);
                  setSearchQuery(e.target.value);
                  setIsDropdownOpen(true);
                }}
                onFocus={() => setIsDropdownOpen(true)}
                placeholder="Search street, landmark, area, or city..."
                className="location-picker-input"
              />
              {showLoadingSuggestions && (
                <Loader2 size={14} className="text-[#6F2794] animate-spin shrink-0" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setIsUserInput(false);
                    isUserInputRef.current = false;
                    setHasSelectedLocation(false);
                    setAddress('');
                    setSearchQuery('');
                    setSearchResults([]);
                    lastSearchedRef.current = '';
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
              disabled={isLocatingGPS}
              className={`location-picker-gps-btn ${isLocatingGPS ? 'opacity-70 cursor-wait' : ''}`}
              title="Locate Current Device GPS Position"
            >
              {isLocatingGPS ? (
                <Loader2 size={13} className="text-[#6F2794] animate-spin shrink-0" />
              ) : (
                <Navigation size={13} className="text-[#6F2794] shrink-0" />
              )}
              <span>{isLocatingGPS ? 'Locating...' : 'Current GPS'}</span>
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
                    size={14}
                    className="text-[#6F2794] shrink-0"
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
                defaultZoom={streetZoomLevel}
                clickableIcons={true}
                controlSize={28}
                mapTypeControl={true}
                mapTypeControlOptions={{
                  style: 2 as google.maps.MapTypeControlStyle, // DROPDOWN_MENU: compact dropdown instead of large horizontal tabs
                }}
                streetViewControl={false}
                fullscreenControl={false}
                internalUsageAttributionIds={[GMP_INTERNAL_USAGE_ATTRIBUTION_ID]}
                style={{ width: '100%', height: '100%', minHeight: '240px' }}
                gestureHandling="greedy"
                onClick={(e) => {
                  const placeId = e.detail?.placeId || (e as any).placeId || null;
                  const latLng = e.detail?.latLng || (e as any).latLng;
                  if (latLng) {
                    const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
                    const lng = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;
                    if (placeId) {
                      if (typeof e.stop === 'function') {
                        e.stop();
                      } else if (typeof (e as any).domEvent?.stopPropagation === 'function') {
                        (e as any).domEvent.stopPropagation();
                      }
                    }
                    if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
                      handlePinpointCoordinates(lat, lng, placeId);
                    }
                  }
                }}
              >
                <GoogleMapController flyTarget={flyTarget} zoom={streetZoomLevel} />
                <AdvancedMarker
                  ref={markerRef}
                  position={{ lat: coords[0], lng: coords[1] }}
                  anchorPoint={['20px', '50px']}
                  draggable={true}
                  onDragStart={() => {
                    setIsReverseGeocoding(true);
                  }}
                  onDrag={(e) => {
                    setIsReverseGeocoding(true);
                    const pos = marker?.position || (e as any)?.target?.position || (e as any)?.latLng;
                    if (pos) {
                      const lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
                      const lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
                      if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
                        setCoords([lat, lng]);
                        const liveLabel = `Pinpointed Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
                        setSearchQuery(liveLabel);
                        setAddress(liveLabel);
                      }
                    }
                  }}
                  onDragEnd={(e) => {
                    const pos = marker?.position || (e as any)?.target?.position || (e as any)?.latLng;
                    let lat: number | undefined;
                    let lng: number | undefined;
                    if (pos) {
                      lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
                      lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
                    }
                    if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
                      handlePinpointCoordinates(lat, lng);
                    } else {
                      handlePinpointCoordinates(coords[0], coords[1]);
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
                      style={{ filter: 'drop-shadow(0 4px 10px rgba(111, 39, 148, 0.35))' }}
                    >
                      <defs>
                        <linearGradient id="gmapPrecisionPinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#6F2794" />
                          <stop offset="100%" stopColor="#9D4EDD" />
                        </linearGradient>
                      </defs>
                      <ellipse cx="20" cy="50" rx="8" ry="2.5" fill="none" stroke="#6F2794" strokeWidth="1.2" opacity="0.6" />
                      <ellipse cx="20" cy="50" rx="3" ry="1.2" fill="#6F2794" />
                      <path
                        d="M20 48C20 48 35 28 35 17.5C35 9.21573 28.2843 2.5 20 2.5C11.7157 2.5 5 9.21573 5 17.5C5 28 20 48 20 48Z"
                        fill="url(#gmapPrecisionPinGrad)"
                        stroke="#FFFFFF"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      <circle cx="20" cy="17.5" r="6.5" fill="#FFFFFF" />
                      <circle cx="20" cy="17.5" r="3" fill="#6F2794" />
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
              style={{ width: '100%', height: '100%', minHeight: '240px' }}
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
                  dragstart: () => {
                    setIsReverseGeocoding(true);
                  },
                  drag: (e) => {
                    setIsReverseGeocoding(true);
                    const m = e.target;
                    const latLng = m.getLatLng();
                    setCoords([latLng.lat, latLng.lng]);
                    const liveLabel = `Pinpointed Location (${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)})`;
                    setSearchQuery(liveLabel);
                    setAddress(liveLabel);
                  },
                  dragend: (e) => {
                    const m = e.target;
                    const latLng = m.getLatLng();
                    handlePinpointCoordinates(latLng.lat, latLng.lng);
                  },
                }}
              />
            </MapContainer>
          )}

          {/* Floating Instructions Pill */}
          <div className="location-picker-hint-pill">
            <Compass size={14} className="text-[#6F2794] animate-spin" style={{ animationDuration: '8s' }} />
            <span>Click map or drag pin to pinpoint location</span>
          </div>

          {/* Reverse Geocoding Indicator */}
          {isReverseGeocoding && (
            <div className="location-picker-reverse-pill">
              <Loader2 size={13} className="animate-spin text-[#9D4EDD]" />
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
            <div className="location-picker-address-display" title={hasSelectedLocation ? address : ''}>
              <MapPin size={14} className="text-[#6F2794] shrink-0" />
              <span className="truncate">
                {hasSelectedLocation
                  ? address || 'Pinpointed on Map'
                  : 'Select a suggestion or tap the map to pin a location'}
              </span>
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
              disabled={!hasSelectedLocation || isReverseGeocoding}
              className={`location-picker-btn-confirm ${!hasSelectedLocation || isReverseGeocoding ? 'is-disabled' : ''}`}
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
  );
};

export const LocationPickerModal: React.FC<LocationPickerModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <LocationPickerModalContent {...props} />;
};
