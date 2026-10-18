import React from 'react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMapEvents,
} from 'react-leaflet';
import L, { type LatLngExpression } from 'leaflet';

const pickup: LatLngExpression = [13.1986, 77.7066];
const destination: LatLngExpression = [12.9784, 77.6408];
const vehiclePosition: LatLngExpression = [13.1053, 77.6726];
const route: LatLngExpression[] = [
  pickup,
  [13.177, 77.695],
  [13.145, 77.684],
  vehiclePosition,
  [13.065, 77.662],
  [13.02, 77.65],
  destination,
];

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

export const JourneyMap: React.FC<JourneyMapProps> = ({ compact = false, onOpenTracking }) => (
  <MapContainer
    className={compact ? 'journey-map journey-map--compact' : 'journey-map'}
    bounds={[pickup, destination]}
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
    <Polyline positions={route} pathOptions={{ color: '#3B50F0', weight: compact ? 4 : 5 }} />
    <CircleMarker center={pickup} radius={compact ? 5 : 7} pathOptions={{ color: '#3B50F0', fillOpacity: 1 }}>
      {!compact && <Tooltip direction="top">Pickup: Terminal 3</Tooltip>}
    </CircleMarker>
    <CircleMarker center={destination} radius={compact ? 5 : 7} pathOptions={{ color: '#EF4444', fillOpacity: 1 }}>
      {!compact && <Tooltip direction="top">Drop: HQ Tech Park</Tooltip>}
    </CircleMarker>
    <Marker position={vehiclePosition} icon={vehicleIcon}>
      {!compact && (
        <Popup>
          <strong>Toyota Etios</strong><br />
          KA 01 MJ 4920 · 48 km/h
        </Popup>
      )}
    </Marker>
    <MapInteractionHandler onOpenTracking={onOpenTracking} />
  </MapContainer>
);

export default JourneyMap;
