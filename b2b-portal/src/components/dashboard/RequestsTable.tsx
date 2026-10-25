import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  Car,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';
import { Button } from '../ui';

export interface TransportRequest {
  code: string;
  pickupTime: string;
  timeRemaining: string;
  pickupLocation: string;
  dropLocation: string;
  vehicleCategory: string;
  status: 'Received' | 'Accepted' | 'Pending' | 'Cancelled';
  canCancel?: boolean;
}

export interface RequestsTableProps {
  searchQuery?: string;
  onViewDetails?: (request: TransportRequest) => void;
  onViewAllRequests?: () => void;
}

export const RECENT_REQUESTS: TransportRequest[] = [
  {
    code: '#REQ-302',
    pickupTime: 'Today, 16:30',
    timeRemaining: 'In 1 hr 20 min',
    pickupLocation: 'HQ Campus, Gate 3',
    dropLocation: 'Whitefield Tech Hub',
    vehicleCategory: 'Executive Sedan',
    status: 'Received',
    canCancel: true,
  },
  {
    code: '#REQ-301',
    pickupTime: 'Today, 18:00',
    timeRemaining: 'In 2 hrs 50 min',
    pickupLocation: 'Tech Vista HQ',
    dropLocation: 'BLR Airport - Terminal 1',
    vehicleCategory: 'Premium SUV',
    status: 'Accepted',
    canCancel: false,
  },
  {
    code: '#REQ-298',
    pickupTime: 'Tomorrow, 08:30',
    timeRemaining: 'Next Morning',
    pickupLocation: 'Main Office',
    dropLocation: 'Central Business District',
    vehicleCategory: 'Executive Sedan',
    status: 'Pending',
    canCancel: false,
  },
];

/** Maps request status to the shared StatusBadge variant */
export const STATUS_MAP: Record<TransportRequest['status'], { variant: StatusVariant; label: string }> = {
  Received: { variant: 'received', label: 'Received' },
  Accepted: { variant: 'accepted', label: 'Accepted' },
  Pending: { variant: 'pending', label: 'Pending' },
  Cancelled: { variant: 'cancelled', label: 'Cancelled' },
};

export const RequestsTable: React.FC<RequestsTableProps> = ({
  searchQuery = '',
  onViewDetails,
  onViewAllRequests,
}) => {
  const navigate = useNavigate();

  const filteredRequests = RECENT_REQUESTS.filter((req) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      req.code.toLowerCase().includes(q) ||
      req.pickupLocation.toLowerCase().includes(q) ||
      req.dropLocation.toLowerCase().includes(q) ||
      req.vehicleCategory.toLowerCase().includes(q) ||
      req.status.toLowerCase().includes(q)
    );
  });

  const handleViewDetails = (req: TransportRequest) => {
    if (onViewDetails) {
      onViewDetails(req);
    } else {
      navigate(ROUTES.MY_REQUESTS);
    }
  };

  return (
    <section
      id="requests-section"
      className="surface-card"
      aria-label="Recent Transportation Requests"
    >
      <SectionHeader
        icon={<Layers size={18} />}
        title="Recent Transportation Requests"
        count={filteredRequests.length}
        countLabel="Recent"
        actionLabel="View all requests"
        onAction={onViewAllRequests || (() => navigate(ROUTES.MY_REQUESTS))}
      />

      {/* Card Grid */}
      {filteredRequests.length === 0 ? (
        <div className="card-section-empty">
          <Layers size={28} className="text-slate-300" />
          <p className="card-section-empty__text">No recent transportation requests</p>
        </div>
      ) : (
        <div className="request-cards-grid recent-requests-grid">
          {filteredRequests.map((req) => {
            const statusInfo = STATUS_MAP[req.status];
            return (
              <article
                key={req.code}
                className="request-card recent-request-card cursor-pointer"
                aria-label={`Transportation Request ${req.code}`}
                onClick={() => handleViewDetails(req)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleViewDetails(req);
                  }
                }}
              >
                {/* Region A: Header (Code + Status) */}
                <div className="request-card__header">
                  <span className="request-card__code">{req.code}</span>
                  <StatusBadge status={statusInfo.variant} label={statusInfo.label} />
                </div>

                {/* Region B: Scheduled Pickup */}
                <div className="request-card__schedule">
                  <span className="request-card__schedule-label">SCHEDULED PICKUP</span>
                  <div className="request-card__schedule-time-row">
                    <span className="request-card__time">{req.pickupTime}</span>
                    {req.timeRemaining && (
                      <span className="request-card__time-remaining">{req.timeRemaining}</span>
                    )}
                  </div>
                </div>

                {/* Region C: Route */}
                <div className="request-card__route">
                  <RouteDisplay
                    pickupLocation={req.pickupLocation}
                    dropLocation={req.dropLocation}
                    compact
                  />
                </div>

                {/* Region D: Footer (Vehicle Category + View Details Action) */}
                <div className="request-card__footer">
                  <div className="request-card__vehicle">
                    <Car size={14} className="text-slate-400" />
                    <span>{req.vehicleCategory}</span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewDetails(req);
                    }}
                    className="request-card__action"
                  >
                    View Details
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default RequestsTable;
