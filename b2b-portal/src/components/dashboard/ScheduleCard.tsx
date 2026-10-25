import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Car,
  User,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { StatusBadge, RouteDisplay, type StatusVariant } from './shared/DashboardPrimitives';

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
  status: 'DRIVER_ASSIGNED' | 'PENDING_ASSIGNMENT' | 'SCHEDULED';
  statusLabel: string;
}

export interface ScheduleCardProps {
  onCallDriver?: (name: string, phone: string) => void;
  onViewDetails?: (departure: ScheduledDeparture) => void;
}

export const SCHEDULED_DEPARTURES: ScheduledDeparture[] = [
  {
    id: 'SCH-001',
    time: '08:30',
    timeSub: 'Today',
    orderCode: 'ORD-261025-0001',
    vehicleCategory: 'Executive Sedan',
    pickupLocation: 'HQ Campus, Gate 3',
    pickupSub: 'Outer Ring Road, Bangalore',
    dropLocation: 'Whitefield Tech Hub',
    dropSub: 'Whitefield, Bangalore',
    driver: {
      name: 'Rajesh Kumar',
      phone: '+91 98451 22345',
      vehicleModel: 'Toyota Innova',
      plateNumber: 'KA 01 MJ 4920',
    },
    status: 'DRIVER_ASSIGNED',
    statusLabel: 'Driver Assigned',
  },
  {
    id: 'SCH-002',
    time: '11:00',
    timeSub: 'Today',
    orderCode: 'ORD-261025-0002',
    vehicleCategory: 'Premium SUV',
    pickupLocation: 'Tech Vista HQ',
    pickupSub: 'Kadubeesanahalli, Bangalore',
    dropLocation: 'BLR Airport - Terminal 1',
    dropSub: 'Devanahalli, Bangalore',
    driver: null,
    status: 'PENDING_ASSIGNMENT',
    statusLabel: 'Pending Assignment',
  },
  {
    id: 'SCH-003',
    time: '14:30',
    timeSub: 'Today',
    orderCode: 'ORD-261025-0003',
    vehicleCategory: 'Executive Sedan',
    pickupLocation: 'Main Office',
    pickupSub: 'Koramangala, Bangalore',
    dropLocation: 'Central Business District',
    dropSub: 'MG Road, Bangalore',
    driver: {
      name: 'Amit Sharma',
      phone: '+91 98452 33456',
      vehicleModel: 'Toyota Camry',
      plateNumber: 'KA 04 EA 1102',
    },
    status: 'DRIVER_ASSIGNED',
    statusLabel: 'Driver Assigned',
  },
  {
    id: 'SCH-004',
    time: '18:00',
    timeSub: 'Today',
    orderCode: 'ORD-261025-0004',
    vehicleCategory: 'Premium SUV',
    pickupLocation: 'HQ Campus, Gate 2',
    pickupSub: 'Outer Ring Road, Bangalore',
    dropLocation: 'Kempegowda International',
    dropSub: 'Devanahalli, Bangalore',
    driver: null,
    status: 'SCHEDULED',
    statusLabel: 'Scheduled',
  },
];

/** Maps departure status to the shared StatusBadge variant */
const STATUS_MAP: Record<ScheduledDeparture['status'], StatusVariant> = {
  DRIVER_ASSIGNED: 'assigned',
  PENDING_ASSIGNMENT: 'pending',
  SCHEDULED: 'scheduled',
};

export const ScheduleCard: React.FC<ScheduleCardProps> = ({
  onCallDriver,
  onViewDetails,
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
        count={SCHEDULED_DEPARTURES.length}
        countLabel="Bookings"
        actionLabel="View all requests"
        onAction={() => navigate(ROUTES.MY_REQUESTS)}
      />

      {SCHEDULED_DEPARTURES.length === 0 ? (
        <div className="card-section-empty">
          <Calendar size={28} className="text-slate-300" />
          <p className="card-section-empty__text">No scheduled departures for today</p>
        </div>
      ) : (
        <div className="departure-cards-grid">
          {SCHEDULED_DEPARTURES.map((item) => (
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
                  status={STATUS_MAP[item.status]}
                  label={item.statusLabel}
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
