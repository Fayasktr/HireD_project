import React from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  Polyline as GooglePolyline,
} from '@vis.gl/react-google-maps';
import {
  CircleMarker,
  MapContainer,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
  Popup,
  TileLayer,
  Tooltip,
  useMapEvents,
} from 'react-leaflet';
import L, { type LatLngExpression } from 'leaflet';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_MAP_ID,
  GMP_INTERNAL_USAGE_ATTRIBUTION_ID,
} from '../../config/maps';

// Coordinates
const pickupCoords = { lat: 13.1986, lng: 77.7066 };
const destinationCoords = { lat: 12.9784, lng: 77.6408 };
const vehicleCoords = { lat: 13.1053, lng: 77.6726 };

const googleRoute = [
  pickupCoords,
  { lat: 13.177, lng: 77.695 },
  { lat: 13.145, lng: 77.684 },
  vehicleCoords,
  { lat: 13.065, lng: 77.662 },
  { lat: 13.02, lng: 77.65 },
  destinationCoords,
];

// Leaflet coordinate formats
const pickupLeaflet: LatLngExpression = [pickupCoords.lat, pickupCoords.lng];
const destinationLeaflet: LatLngExpression = [destinationCoords.lat, destinationCoords.lng];
const vehicleLeaflet: LatLngExpression = [vehicleCoords.lat, vehicleCoords.lng];
const leafletRoute: LatLngExpression[] = googleRoute.map((p) => [p.lat, p.lng]);

const vehicleIcon = L.divIcon({
  className: 'journey-map-vehicle-icon',
  html: '<span aria-hidden="true">●</span>',
  iconAnchor: [15, 15],
  iconSize: [30, 30],
});

interface JourneyMapProps {
  compact?: boolean;
  onOpenTracking?: () => void;
}

const MapInteractionHandler: React.FC<{ onOpenTracking?: () => void }> = ({ onOpenTracking }) => {
  useMapEvents({ click: () => onOpenTracking?.() });
  return null;
};

/**
 * Google Maps implementation of JourneyMap
 */
const GoogleJourneyMap: React.FC<JourneyMapProps> = ({ compact = false, onOpenTracking }) => {
  return (
    <div
      className={compact ? 'journey-map journey-map--compact' : 'journey-map'}
      onClick={() => compact && onOpenTracking?.()}
      style={{ width: '100%', height: '100%', minHeight: compact ? '200px' : '360px', position: 'relative' }}
    >
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['marker', 'geometry']}>
        <GoogleMap
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={vehicleCoords}
          defaultZoom={compact ? 10 : 11}
          internalUsageAttributionIds={[GMP_INTERNAL_USAGE_ATTRIBUTION_ID]}
          disableDefaultUI={compact}
          gestureHandling={compact ? 'none' : 'cooperative'}
          style={{ width: '100%', height: '100%' }}
          onClick={() => onOpenTracking?.()}
        >
          {/* Pickup Marker */}
          <AdvancedMarker position={pickupCoords} title="Pickup: Terminal 3">
            <Pin background="#3B50F0" borderColor="#1D4ED8" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {/* Destination Marker */}
          <AdvancedMarker position={destinationCoords} title="Drop: HQ Tech Park">
            <Pin background="#EF4444" borderColor="#B91C1C" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {/* Real-time Vehicle Marker */}
          <AdvancedMarker position={vehicleCoords} title="Toyota Etios · KA 01 MJ 4920">
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
                border: '2.5px solid #FFFFFF',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              🚗
            </div>
          </AdvancedMarker>

          {/* Route Polyline */}
          <GooglePolyline
            path={googleRoute}
            strokeColor="#3B50F0"
            strokeWeight={compact ? 4 : 5}
            strokeOpacity={0.9}
          />
        </GoogleMap>
      </APIProvider>
    </div>
  );
};

/**
 * Fallback Leaflet implementation used when VITE_GOOGLE_MAPS_API_KEY is not yet populated
 */
const LeafletJourneyMap: React.FC<JourneyMapProps> = ({ compact = false, onOpenTracking }) => (
  <MapContainer
    className={compact ? 'journey-map journey-map--compact' : 'journey-map'}
    bounds={[pickupLeaflet, destinationLeaflet]}
    boundsOptions={{ padding: compact ? [12, 12] : [42, 42] }}
    zoomControl={!compact}
    scrollWheelZoom={!compact}
    dragging={!compact}
    doubleClickZoom={!compact}
    keyboard={!compact}
    attributionControl={!compact}
    aria-label="Live route from Bengaluru Airport to HQ Tech Park"
  >
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
    <LeafletPolyline positions={leafletRoute} pathOptions={{ color: '#3B50F0', weight: compact ? 4 : 5 }} />
    <CircleMarker center={pickupLeaflet} radius={compact ? 5 : 7} pathOptions={{ color: '#3B50F0', fillOpacity: 1 }}>
      {!compact && <Tooltip direction="top">Pickup: Terminal 3</Tooltip>}
    </CircleMarker>
    <CircleMarker center={destinationLeaflet} radius={compact ? 5 : 7} pathOptions={{ color: '#EF4444', fillOpacity: 1 }}>
      {!compact && <Tooltip direction="top">Drop: HQ Tech Park</Tooltip>}
    </CircleMarker>
    <LeafletMarker position={vehicleLeaflet} icon={vehicleIcon}>
      {!compact && (
        <Popup>
          <strong>Toyota Etios</strong><br />
          KA 01 MJ 4920 · 48 km/h
        </Popup>
      )}
    </LeafletMarker>
    <MapInteractionHandler onOpenTracking={onOpenTracking} />
  </MapContainer>
);

export const JourneyMap: React.FC<JourneyMapProps> = (props) => {
  if (GOOGLE_MAPS_API_KEY) {
    return <GoogleJourneyMap {...props} />;
  }
  return <LeafletJourneyMap {...props} />;
};

export default JourneyMap;
