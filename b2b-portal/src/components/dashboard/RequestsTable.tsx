import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  Car,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';
import { Button } from '../ui';
import { MOCK_RECENT_REQUESTS } from './__fixtures__/dashboardTestData';

/**
 * Authoritative OrderStatus Enum values from backend/prisma/schema.prisma:
 * DRAFT, RECEIVED, ACCEPTED, DRIVER_ASSIGNED, ONGOING, REJECTED, CANCELLED, COMPLETED
 */
export type BackendOrderStatus =
  | 'DRAFT'
  | 'RECEIVED'
  | 'ACCEPTED'
  | 'DRIVER_ASSIGNED'
  | 'ONGOING'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | string;

export interface TransportRequest {
  id?: string;
  code: string;
  pickupTime: string;
  timeRemaining: string;
  pickupLocation: string;
  dropLocation: string;
  vehicleCategory: string;
  status: BackendOrderStatus;
  canCancel?: boolean;
}

export interface RequestsTableProps {
  requests?: TransportRequest[];
  isLoading?: boolean;
  error?: string | null;
  searchQuery?: string;
  onViewDetails?: (request: TransportRequest) => void;
  onViewAllRequests?: () => void;
  onRetry?: () => void;
}

/**
 * Retained for backwards-compatible test imports.
 * Production components must receive live records via props.
 */
export const RECENT_REQUESTS = MOCK_RECENT_REQUESTS;

/**
 * Maps authoritative Prisma OrderStatus enum values to StatusBadge variants and human labels.
 */
export const STATUS_MAP: Record<string, { variant: StatusVariant; label: string }> = {
  // Authoritative Prisma OrderStatus enums
  DRAFT: { variant: 'pending', label: 'Draft' },
  RECEIVED: { variant: 'received', label: 'Received' },
  ACCEPTED: { variant: 'accepted', label: 'Accepted' },
  DRIVER_ASSIGNED: { variant: 'assigned', label: 'Driver Assigned' },
  ONGOING: { variant: 'in-transit', label: 'In Transit' },
  REJECTED: { variant: 'cancelled', label: 'Rejected' },
  CANCELLED: { variant: 'cancelled', label: 'Cancelled' },
  COMPLETED: { variant: 'completed', label: 'Completed' },
  PENDING_REVIEW: { variant: 'pending', label: 'Under Review' },

  // Title-case aliases for resilient legacy/mock fallback support
  Received: { variant: 'received', label: 'Received' },
  Accepted: { variant: 'accepted', label: 'Accepted' },
  Pending: { variant: 'pending', label: 'Pending' },
  Cancelled: { variant: 'cancelled', label: 'Cancelled' },
  Ongoing: { variant: 'in-transit', label: 'In Transit' },
  Completed: { variant: 'completed', label: 'Completed' },
};

export const RequestsTable: React.FC<RequestsTableProps> = ({
  requests = [],
  isLoading = false,
  error = null,
  searchQuery = '',
  onViewDetails,
  onViewAllRequests,
  onRetry,
}) => {
  const navigate = useNavigate();

  const filteredRequests = requests.filter((req) => {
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

      {isLoading ? (
        <div className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-xl bg-slate-50/60 text-slate-500">
          <Loader2 size={24} className="animate-spin text-[#6F2794]" />
          <p className="text-xs font-medium">Fetching recent transport requests...</p>
        </div>
      ) : error ? (
        <div className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl bg-rose-50/40 p-4 text-center text-rose-700 border border-rose-100">
          <AlertCircle size={22} className="text-rose-500" />
          <p className="text-xs font-semibold">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 shadow-xs border border-rose-200 hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="card-section-empty">
          <Layers size={28} className="text-slate-300" />
          <p className="card-section-empty__text">No recent transportation requests</p>
        </div>
      ) : (
        <div className="request-cards-grid recent-requests-grid">
          {filteredRequests.map((req) => {
            const statusInfo = STATUS_MAP[req.status] || { variant: 'pending', label: req.status };
            return (
              <article
                key={req.id || req.code}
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
