import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  Car,
  User,
  Phone,
  AlertCircle,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';
import { Button } from '../ui';
import { MOCK_RECENT_REQUESTS } from './__fixtures__/dashboardTestData';
import { DriverAvatar, isDriverAssignedStatus } from './shared/DriverBadge';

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
  pickupTime?: string;
  timeRemaining?: string;
  pickupLocation: string;
  dropLocation?: string;
  destination?: string;
  dropAddress?: string;
  vehicleCategory: string;
  status: BackendOrderStatus;
  canCancel?: boolean;
  driver?: {
    id?: string;
    name: string;
    phone?: string;
    avatarUrl?: string;
    vehicleModel?: string;
    plateNumber?: string;
  } | null;
  vehicle?: {
    id?: string;
    model?: string;
    plateNumber?: string;
    category?: string;
  } | null;
}

export interface RequestsTableProps {
  requests?: TransportRequest[];
  isLoading?: boolean;
  error?: string | null;
  searchQuery?: string;
  onCallDriver?: (name: string, phone: string) => void;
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
  onCallDriver,
  onViewDetails,
  onViewAllRequests,
  onRetry,
}) => {
  const navigate = useNavigate();

  const filteredRequests = requests.filter((req) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const drop = req.dropLocation || req.destination || req.dropAddress || '';
    return (
      (req.code || '').toLowerCase().includes(q) ||
      (req.pickupLocation || '').toLowerCase().includes(q) ||
      drop.toLowerCase().includes(q) ||
      (req.vehicleCategory || '').toLowerCase().includes(q) ||
      (req.status || '').toLowerCase().includes(q)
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
        actionLabel="View all requests"
        onAction={onViewAllRequests || (() => navigate(ROUTES.MY_REQUESTS))}
      />

      {isLoading ? (
        <div className="request-cards-grid recent-requests-grid">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div key={idx} className="request-card recent-request-card pointer-events-none" aria-hidden="true">
              <div className="request-card__header flex items-center justify-between">
                <div className="dashboard-shimmer h-4 w-24 rounded" />
                <div className="dashboard-shimmer h-5 w-20 rounded-full" />
              </div>
              <div className="request-card__schedule mt-2">
                <div className="dashboard-shimmer h-2.5 w-28 rounded mb-1.5" />
                <div className="dashboard-shimmer h-4 w-36 rounded" />
              </div>
              <div className="request-card__route mt-3">
                <div className="flex items-center gap-2">
                  <div className="dashboard-shimmer h-3 w-3 rounded-full shrink-0" />
                  <div className="dashboard-shimmer h-3 w-3/4 rounded" />
                </div>
                <div className="h-2.5 ml-1 border-l-2 border-dashed border-slate-200" />
                <div className="flex items-center gap-2">
                  <div className="dashboard-shimmer h-3 w-3 rounded-full shrink-0" />
                  <div className="dashboard-shimmer h-3 w-2/3 rounded" />
                </div>
              </div>
              <div className="request-card__footer mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="dashboard-shimmer h-4 w-4 rounded" />
                  <div className="dashboard-shimmer h-3.5 w-20 rounded" />
                </div>
                <div className="dashboard-shimmer h-7 w-24 rounded-lg" />
              </div>
            </div>
          ))}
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
          <div className="card-section-empty__icon-wrapper">
            <Layers size={22} />
          </div>
          <h4 className="card-section-empty__title">
            {searchQuery ? 'No Matching Requests' : 'No Recent Transport Requests'}
          </h4>
          <p className="card-section-empty__desc">
            {searchQuery
              ? `No transport requests match "${searchQuery}". Check the search term or clear the filter.`
              : 'You have not submitted any transport requests yet. Schedule professional drivers for your company fleet.'}
          </p>
          {!searchQuery && (
            <button
              type="button"
              onClick={() => navigate(ROUTES.BOOK_DRIVER)}
              className="card-section-empty__cta"
            >
              Create Request
            </button>
          )}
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
                {(req.pickupTime || req.timeRemaining) && (
                  <div className="request-card__schedule">
                    <span className="request-card__schedule-label">SCHEDULED PICKUP</span>
                    <div className="request-card__schedule-time-row">
                      {req.pickupTime && <span className="request-card__time">{req.pickupTime}</span>}
                      {req.timeRemaining && (
                        <span className="request-card__time-remaining">{req.timeRemaining}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Region C: Route */}
                <div className="request-card__route">
                  <RouteDisplay
                    pickupLocation={req.pickupLocation}
                    dropLocation={req.dropLocation || req.destination || (req as any).dropAddress || ''}
                  />
                </div>

                {/* Driver Assignment Block (Rendered if driver is attached or status is driver assigned / ongoing / completed) */}
                {(req.driver || isDriverAssignedStatus(req.status)) && (
                  <div className="request-card__driver">
                    {req.driver && (req.driver.name || req.driver.avatarUrl) ? (
                      <>
                        <DriverAvatar avatarUrl={req.driver.avatarUrl} name={req.driver.name} />
                        <div className="request-card__driver-info">
                          <div className="departure-card__driver-name-row">
                            <span className="request-card__driver-name">{req.driver.name}</span>
                            {req.driver.phone && onCallDriver && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCallDriver(req.driver!.name, req.driver!.phone!);
                                }}
                                className="departure-card__driver-call"
                                title={`Call ${req.driver.name}`}
                                aria-label={`Call ${req.driver.name}`}
                              >
                                <Phone size={11} />
                              </button>
                            )}
                          </div>
                          {(() => {
                            const vehicleModel = req.driver.vehicleModel || req.vehicle?.model;
                            const plateNumber = req.driver.plateNumber || req.vehicle?.plateNumber;
                            const driverPhone = req.driver.phone;
                            const driverSubtitle = driverPhone
                              ? `Chauffeur · ${driverPhone}`
                              : vehicleModel && plateNumber
                              ? `${plateNumber} · ${vehicleModel}`
                              : 'Assigned Driver';
                            return (
                              <span className="request-card__driver-vehicle">
                                {driverSubtitle}
                              </span>
                            );
                          })()}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="departure-card__driver-icon departure-card__driver-icon--assigned">
                          <User size={13} />
                        </div>
                        <div className="request-card__driver-info">
                          <span className="request-card__driver-name">Driver Assigned</span>
                          <span className="request-card__driver-vehicle text-slate-400">Details arriving shortly</span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Region D: Footer (Vehicle Number & Name + View Details Action) */}
                <div className="request-card__footer">
                  <div className="request-card__vehicle">
                    <Car size={14} className="text-slate-400 shrink-0" />
                    <span>
                      {(() => {
                        const vehicleModel = req.vehicle?.model || (req.vehicle as any)?.makeModel || req.driver?.vehicleModel;
                        const plateNumber = req.vehicle?.plateNumber || (req.vehicle as any)?.registrationNumber || req.driver?.plateNumber;

                        if (plateNumber && vehicleModel) {
                          return `${plateNumber} • ${vehicleModel}`;
                        }
                        if (plateNumber) return plateNumber;
                        if (vehicleModel) return vehicleModel;
                        return req.vehicleCategory
                          ? req.vehicleCategory.charAt(0).toUpperCase() + req.vehicleCategory.slice(1).toLowerCase()
                          : 'Corporate Vehicle';
                      })()}
                    </span>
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
