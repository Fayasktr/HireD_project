import React, { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Marker,
  Popup,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L, { type LatLngExpression } from 'leaflet';
import { MapPin, ExternalLink, X } from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';

interface LiveMapSectionProps {
  selectedTrip: ActiveTripItem;
  allTrips?: ActiveTripItem[];
  onSelectTrip?: (trip: ActiveTripItem) => void;
  onClose?: () => void;
}

// Custom vehicle marker icon
const vehicleMarkerIcon = L.divIcon({
  className: 'journey-map-vehicle-icon',
  html: '<span style="font-size: 13px; line-height: 1;" aria-hidden="true">🚗</span>',
  iconAnchor: [15, 15],
  iconSize: [30, 30],
});

// Component to dynamically adjust map view & bounds when selectedTrip updates
const MapBoundsUpdater: React.FC<{
  bounds: LatLngExpression[];
}> = ({ bounds }) => {
  const map = useMap();

  useEffect(() => {
    if (bounds && bounds.length >= 2) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, {
        padding: [35, 35],
        maxZoom: 14,
      });
    }

    // Leaflet needs invalidateSize() when rendered in animated sliding containers
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 350);

    return () => clearTimeout(timer);
  }, [bounds, map]);

  return null;
};

export const LiveMapSection: React.FC<LiveMapSectionProps> = ({
  selectedTrip,
  onClose,
}) => {
  const pickupCoords: LatLngExpression = selectedTrip.originLocation;
  const destCoords: LatLngExpression = selectedTrip.destinationLocation;
  const vehicleCoords: LatLngExpression = selectedTrip.currentLocation;

  const routePositions: LatLngExpression[] =
    selectedTrip.routeCoordinates && selectedTrip.routeCoordinates.length > 0
      ? selectedTrip.routeCoordinates
      : [pickupCoords, vehicleCoords, destCoords];

  const mapBounds: LatLngExpression[] = [pickupCoords, destCoords, vehicleCoords];

  return (
    <div className="live-map-card">
      {/* Map Header */}
      <div className="live-map-header">
        <div className="live-map-title-row">
          <div className="live-map-title">
            <MapPin size={16} color="#6F2794" />
            <span>Live Driver Locations</span>
          </div>
          <span className="live-updates-tag" style={{ padding: '3px 10px', fontSize: 11 }}>
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                backgroundColor: '#10B981',
                display: 'inline-block',
              }}
            />
            Live
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => alert(`Opening full tracking window for ${selectedTrip.tripCode}`)}
            className="live-map-view-link"
            style={{ background: 'none', border: 'none' }}
          >
            <span>View Full Map</span>
            <ExternalLink size={13} />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Map"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 26,
                height: 26,
                borderRadius: 6,
                border: '1px solid #CBD5E1',
                backgroundColor: '#F8FAFC',
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Map Viewport with React Leaflet */}
      <div className="live-map-viewport" style={{ height: 460 }}>
        <MapContainer
          className="journey-map"
          bounds={[pickupCoords, destCoords]}
          boundsOptions={{ padding: [35, 35] }}
          zoomControl={true}
          scrollWheelZoom={true}
          dragging={true}
          aria-label={`Live Map route for ${selectedTrip.tripCode}`}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Polyline Route */}
          <Polyline
            positions={routePositions}
            pathOptions={{ color: '#6F2794', weight: 5, opacity: 0.85 }}
          />

          {/* Pickup Location Circle */}
          <CircleMarker
            center={pickupCoords}
            radius={7}
            pathOptions={{ color: '#10B981', fillColor: '#10B981', fillOpacity: 1, weight: 2 }}
          >
            <Tooltip direction="top" permanent={false}>
              <strong>Pickup:</strong> {selectedTrip.pickup.title}
            </Tooltip>
          </CircleMarker>

          {/* Destination Location Circle */}
          <CircleMarker
            center={destCoords}
            radius={7}
            pathOptions={{ color: '#EF4444', fillColor: '#EF4444', fillOpacity: 1, weight: 2 }}
          >
            <Tooltip direction="top" permanent={false}>
              <strong>Destination:</strong> {selectedTrip.destination.title}
            </Tooltip>
          </CircleMarker>

          {/* Vehicle Marker */}
          <Marker position={vehicleCoords} icon={vehicleMarkerIcon}>
            <Popup>
              <div style={{ padding: '2px 4px', fontSize: '12px' }}>
                <strong style={{ color: '#0F172A', display: 'block', marginBottom: 2 }}>
                  {selectedTrip.driver.name}
                </strong>
                <span style={{ color: '#475569', display: 'block' }}>
                  {selectedTrip.vehicle.model}
                </span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#6F2794' }}>
                  {selectedTrip.vehicle.licensePlate}
                </span>
              </div>
            </Popup>
          </Marker>

          {/* Dynamic bounds synchronizer */}
          <MapBoundsUpdater bounds={mapBounds} />
        </MapContainer>

        {/* Floating Destination Badge */}
        <div
          style={{
            position: 'absolute',
            right: 14,
            top: 14,
            zIndex: 1000,
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            borderRadius: 8,
            padding: '6px 12px',
            border: '1px solid #CBD5E1',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 800,
            color: '#0F172A',
            pointerEvents: 'none',
          }}
        >
          <MapPin size={14} color="#6F2794" />
          <span>{selectedTrip.destination.title}</span>
        </div>
      </div>
    </div>
  );
};

export default LiveMapSection;
