import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Car,
  User,
  Phone,
  AlertCircle,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';
import { DriverAvatar } from './shared/DriverBadge';
import { isDriverAssignedStatus } from '../../utils/status';
import { MOCK_SCHEDULED_DEPARTURES } from './__fixtures__/dashboardTestData';

/**
 * Authoritative trip and order status enums from backend schema:
 * OrderStatus: DRAFT, RECEIVED, ACCEPTED, DRIVER_ASSIGNED, ONGOING, REJECTED, CANCELLED, COMPLETED
 * TripStatus: ASSIGNED, DRIVER_REACHED_PICKUP, ONGOING, DRIVER_REACHED_DESTINATION, ISSUE_IN_BETWEEN_TRIP, CLOSED, etc.
 */
export type ScheduledDepartureStatus =
  | 'DRIVER_ASSIGNED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'SCHEDULED'
  | 'PENDING_ASSIGNMENT'
  | 'RECEIVED'
  | string;

export interface ScheduledDeparture {
  id: string;
  time: string;
  timeSub: string;
  orderCode: string;
  vehicleCategory: string;
  pickupLocation: string;
  pickupSub: string;
  dropLocation: string;
  destination?: string;
  dropAddress?: string;
  dropSub: string;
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
  status: ScheduledDepartureStatus;
  statusLabel: string;
}

export interface ScheduleCardProps {
  departures?: ScheduledDeparture[];
  isLoading?: boolean;
  error?: string | null;
  onCallDriver?: (name: string, phone: string) => void;
  onViewDetails?: (departure: ScheduledDeparture) => void;
  onRetry?: () => void;
}

/**
 * Retained for backwards-compatible test imports.
 * Production components must receive live records via props.
 */
export const SCHEDULED_DEPARTURES = MOCK_SCHEDULED_DEPARTURES;

/** Maps departure status to the shared StatusBadge variant */
const STATUS_MAP: Record<string, StatusVariant> = {
  // Authoritative Prisma TripStatus and OrderStatus enums
  DRIVER_ASSIGNED: 'assigned',
  ASSIGNED: 'assigned',
  ACCEPTED: 'accepted',
  SCHEDULED: 'scheduled',
  PENDING_ASSIGNMENT: 'pending',
  RECEIVED: 'received',
  ONGOING: 'in-transit',
  COMPLETED: 'completed',
  CLOSED: 'completed',
  CANCELLED: 'cancelled',
};

export const ScheduleCard: React.FC<ScheduleCardProps> = ({
  departures = [],
  isLoading = false,
  error = null,
  onCallDriver,
  onViewDetails,
  onRetry,
}) => {
  const navigate = useNavigate();

  const handleViewDetails = (item: ScheduledDeparture) => {
    if (onViewDetails) {
      onViewDetails(item);
    } else if (item.driver && onCallDriver) {
      onCallDriver(item.driver.name, item.driver.phone || '');
    } else {
      navigate(ROUTES.MY_REQUESTS);
    }
  };

  return (
    <section
      id="schedule-section"
      className="surface-card"
      aria-label="Today's Scheduled Departures"
    >
      <SectionHeader
        icon={<Calendar size={18} />}
        title="Today's Scheduled Departures"
        actionLabel="View all requests"
        onAction={() => navigate(ROUTES.MY_REQUESTS)}
      />

      {isLoading ? (
        <div className="departure-cards-grid">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div key={idx} className="departure-card pointer-events-none" aria-hidden="true">
              <div className="departure-card__header flex items-center justify-between">
                <div className="departure-card__time-block">
                  <div className="dashboard-shimmer h-4 w-16 rounded" />
                  <div className="dashboard-shimmer h-3 w-12 rounded mt-1.5" />
                </div>
                <div className="dashboard-shimmer h-5 w-24 rounded-full" />
              </div>
              <div className="departure-card__route mt-3">
                <div className="flex items-center gap-2">
                  <div className="dashboard-shimmer h-3.5 w-3.5 rounded-full shrink-0" />
                  <div className="dashboard-shimmer h-3.5 w-3/4 rounded" />
                </div>
                <div className="h-3 ml-1.5 border-l-2 border-dashed border-slate-200" />
                <div className="flex items-center gap-2">
                  <div className="dashboard-shimmer h-3.5 w-3.5 rounded-full shrink-0" />
                  <div className="dashboard-shimmer h-3.5 w-2/3 rounded" />
                </div>
              </div>
              <div className="departure-card__footer pt-2.5 mt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="dashboard-shimmer h-7 w-7 rounded-full" />
                  <div className="dashboard-shimmer h-3.5 w-24 rounded" />
                </div>
                <div className="dashboard-shimmer h-6 w-16 rounded-md" />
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
      ) : departures.length === 0 ? (
        <div className="card-section-empty">
          <div className="card-section-empty__icon-wrapper">
            <Calendar size={22} />
          </div>
          <h4 className="card-section-empty__title">No Scheduled Departures Today</h4>
          <p className="card-section-empty__desc">
            Accepted trips scheduled for today will appear here with assigned driver details and route timing.
          </p>
          <button
            type="button"
            onClick={() => navigate(ROUTES.BOOK_DRIVER)}
            className="card-section-empty__cta"
          >
            Book a Driver
          </button>
        </div>
      ) : (
        <div className="departure-cards-grid">
          {departures.map((item) => (
            <article
              key={item.id}
              className="departure-card cursor-pointer"
              aria-label={`Departure at ${item.time} (${item.orderCode})`}
              onClick={() => handleViewDetails(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleViewDetails(item);
                }
              }}
            >
              {/* Header: Time + Status */}
              <div className="departure-card__header">
                <div className="departure-card__time-block">
                  <span className="departure-card__time">{item.time}</span>
                  <span className="departure-card__time-sub">{item.timeSub}</span>
                </div>
                <StatusBadge
                  status={STATUS_MAP[item.status] || 'scheduled'}
                  label={item.statusLabel || item.status}
                />
              </div>

              {/* Booking Reference */}
              <div className="departure-card__ref">
                <span className="departure-card__order-code">{item.orderCode}</span>
              </div>

              {/* Route */}
              <RouteDisplay
                pickupLocation={item.pickupLocation}
                pickupSub={item.pickupSub}
                dropLocation={item.dropLocation || item.destination || (item as any).dropAddress || ''}
                dropSub={item.dropSub}
              />

              {/* Vehicle Number & Name */}
              <div className="departure-card__vehicle">
                <Car size={14} className="text-slate-400 shrink-0" />
                <span>
                  {(() => {
                    const vehicleModel = item.vehicle?.model || (item.vehicle as any)?.makeModel || item.driver?.vehicleModel;
                    const plateNumber = item.vehicle?.plateNumber || (item.vehicle as any)?.registrationNumber || item.driver?.plateNumber;

                    if (plateNumber && vehicleModel) {
                      return `${plateNumber} • ${vehicleModel}`;
                    }
                    if (plateNumber) return plateNumber;
                    if (vehicleModel) return vehicleModel;
                    return item.vehicleCategory
                      ? item.vehicleCategory.charAt(0).toUpperCase() + item.vehicleCategory.slice(1).toLowerCase()
                      : 'Corporate Vehicle';
                  })()}
                </span>
              </div>

              {/* Driver Assignment */}
              <div className="departure-card__driver">
                {item.driver && (item.driver.name || item.driver.avatarUrl) ? (
                  <>
                    <DriverAvatar avatarUrl={item.driver.avatarUrl} name={item.driver.name} />
                    <div className="departure-card__driver-info">
                      <div className="departure-card__driver-name-row">
                        <span className="departure-card__driver-name">{item.driver.name}</span>
                        {item.driver.phone && onCallDriver && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCallDriver(item.driver!.name, item.driver!.phone!);
                            }}
                            className="departure-card__driver-call"
                            title={`Call ${item.driver.name}`}
                            aria-label={`Call ${item.driver.name}`}
                          >
                            <Phone size={12} />
                          </button>
                        )}
                      </div>
                      {(() => {
                        const vehicleModel = item.driver.vehicleModel || item.vehicle?.model;
                        const plateNumber = item.driver.plateNumber || item.vehicle?.plateNumber;
                        const driverPhone = item.driver.phone;
                        const driverSubtitle = driverPhone
                          ? `Chauffeur · ${driverPhone}`
                          : vehicleModel && plateNumber
                          ? `${plateNumber} · ${vehicleModel}`
                          : 'Assigned Driver';
                        return (
                          <span className="departure-card__driver-vehicle">
                            {driverSubtitle}
                          </span>
                        );
                      })()}
                    </div>
                  </>
                ) : isDriverAssignedStatus(item.status) ? (
                  <>
                    <div className="departure-card__driver-icon departure-card__driver-icon--assigned">
                      <User size={14} />
                    </div>
                    <div className="departure-card__driver-info">
                      <span className="departure-card__driver-name">Driver Assigned</span>
                      <span className="departure-card__driver-vehicle text-slate-400">Details arriving shortly</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="departure-card__driver-icon departure-card__driver-icon--empty">
                      <User size={14} />
                    </div>
                    <span className="departure-card__driver-unassigned">Not yet assigned</span>
                  </>
                )}
              </div>

              {/* Action */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleViewDetails(item);
                }}
                className="departure-card__action"
              >
                View Details
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default ScheduleCard;
