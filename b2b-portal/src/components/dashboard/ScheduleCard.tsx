import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Car,
  User,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';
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
  dropSub: string;
  driver?: {
    name: string;
    phone?: string;
    avatarUrl?: string;
    vehicleModel?: string;
    plateNumber?: string;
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
        count={departures.length}
        countLabel="Bookings"
        actionLabel="View all requests"
        onAction={() => navigate(ROUTES.MY_REQUESTS)}
      />

      {isLoading ? (
        <div className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-xl bg-slate-50/60 text-slate-500">
          <Loader2 size={24} className="animate-spin text-[#6F2794]" />
          <p className="text-xs font-medium">Checking today's scheduled departures...</p>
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
          <Calendar size={28} className="text-slate-300" />
          <p className="card-section-empty__text">No scheduled departures for today</p>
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
                dropLocation={item.dropLocation}
                dropSub={item.dropSub}
              />

              {/* Vehicle Category */}
              <div className="departure-card__vehicle">
                <Car size={14} className="text-slate-400" />
                <span>{item.vehicleCategory}</span>
              </div>

              {/* Driver Assignment */}
              <div className="departure-card__driver">
                {item.driver ? (
                  <>
                    <div className="departure-card__driver-icon">
                      <User size={14} />
                    </div>
                    <div className="departure-card__driver-info">
                      <span className="departure-card__driver-name">{item.driver.name}</span>
                      {item.driver.vehicleModel && item.driver.plateNumber && (
                        <span className="departure-card__driver-vehicle">
                          {item.driver.vehicleModel} · {item.driver.plateNumber}
                        </span>
                      )}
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
