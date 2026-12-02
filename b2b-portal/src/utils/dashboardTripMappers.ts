import type { TransportationRequestItem, TimelineEvent, RequestStatus } from '../components/my-requests/myRequestsTypes';
import type { TransportRequest } from '../components/dashboard/RequestsTable';
import type { ActiveJourneyItem } from '../components/dashboard/ActiveJourneysSection';
import type { ScheduledDeparture } from '../components/dashboard/ScheduleCard';
import { ORDER_STATUS } from '../constants/orderStatuses';

/**
 * Pure Domain Mappers: Transforms dashboard-specific data contracts
 * into the standardized TransportationRequestItem interface required by RequestDetailsDrawer.
 *
 * Follows SOLID Principles:
 * - Single Responsibility: Encapsulates timeline assembly and field normalization.
 * - Open/Closed: Easily extendable for new trip types without touching UI components.
 * - Dependency Inversion: Pure mapping functions with zero React or HTTP dependencies.
 */

/**
 * Maps a Recent Transportation Request to a full TransportationRequestItem
 */
export function mapTransportRequestToItem(req: TransportRequest): TransportationRequestItem {
  const upperStatus = (req.status || '').toUpperCase();
  const isCancelled = upperStatus === ORDER_STATUS.CANCELLED;
  const isRejected = upperStatus === ORDER_STATUS.REJECTED;
  const isAccepted = upperStatus === ORDER_STATUS.ACCEPTED;
  const isReceived = upperStatus === ORDER_STATUS.RECEIVED;
  const isDriverAssigned = upperStatus === ORDER_STATUS.DRIVER_ASSIGNED;
  const isOngoing = upperStatus === ORDER_STATUS.ONGOING;
  const isCompleted = upperStatus === ORDER_STATUS.COMPLETED;

  const normalizedStatus: RequestStatus = isCancelled
    ? ORDER_STATUS.CANCELLED
    : isRejected
      ? ORDER_STATUS.REJECTED
      : isCompleted
        ? ORDER_STATUS.COMPLETED
        : isOngoing
          ? ORDER_STATUS.ONGOING
          : isDriverAssigned
            ? ORDER_STATUS.DRIVER_ASSIGNED
            : isAccepted
              ? ORDER_STATUS.ACCEPTED
              : isReceived
                ? ORDER_STATUS.RECEIVED
                : 'PENDING_REVIEW';

  const statusColor: TransportationRequestItem['statusColor'] = isCancelled || isRejected
    ? 'rose'
    : isCompleted
      ? 'purple'
      : isOngoing || isDriverAssigned || isAccepted
        ? 'green'
        : isReceived
          ? 'blue'
          : 'amber';

  const cleanCode = req.code.replace(/^#/, '');

  const lifecycleTimeline: TimelineEvent[] = [
    {
      title: 'Request Submitted',
      timestamp: 'Today, 10:30',
      status: 'completed',
      description: 'Corporate transportation booking created by Partner Admin.',
    },
    {
      title: isCancelled
        ? 'Request Cancelled'
        : isAccepted
          ? 'Dispatch Approved'
          : 'Under Dispatch Review',
      timestamp: isCancelled ? 'Cancelled' : isAccepted ? 'Today, 11:15' : 'In Progress',
      status: isCancelled ? 'cancelled' : isAccepted ? 'completed' : 'in_progress',
      description: isCancelled
        ? 'Booking cancelled by corporate administrator.'
        : isAccepted
          ? 'Vehicle category and route approved by HireD central desk.'
          : 'Awaiting SLA dispatch authorization and vehicle lock.',
    },
    {
      title: 'Driver & Vehicle Assignment',
      timestamp: isAccepted ? 'In Progress' : undefined,
      status: isCancelled ? 'pending' : isAccepted ? 'in_progress' : 'pending',
      description: isAccepted
        ? 'Matching vetted executive chauffeur from corporate fleet.'
        : 'Assigned upon request confirmation.',
    },
    {
      title: 'Trip Execution & Drop-off',
      status: 'pending',
      description: 'Live GPS telemetry and verification OTP will be issued at pickup.',
    },
  ];

  return {
    id: cleanCode,
    refCode: req.code.startsWith('#') ? req.code : `#${req.code}`,
    tripType: 'POINT_TO_POINT',
    tripTypeDisplay: 'Corporate Point-to-Point Commute',
    scheduledDateLabel: req.pickupTime || 'Today',
    scheduledTripDate: req.pickupTime || 'Today',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: req.timeRemaining
      ? {
        type: 'upcoming',
        text: req.timeRemaining,
      }
      : undefined,
    origin: {
      label: 'PICKUP',
      address: req.pickupLocation,
      time: req.pickupTime || 'As scheduled',
    },
    destination: {
      label: 'DESTINATION',
      address: req.dropLocation || (req as any).destination || (req as any).dropAddress || '',
    },
    vehicle: {
      name: req.vehicleCategory,
      tier: req.vehicleCategory,
    },
    status: normalizedStatus,
    statusDisplay: req.status,
    statusColor,
    lifecycleTimeline,
    journeyDetails: {
      pickupFullAddress: req.pickupLocation,
      pickupTime: req.pickupTime || 'As scheduled',
      dropFullAddress: req.dropLocation || (req as any).destination || (req as any).dropAddress || '',
      dropTime: req.timeRemaining ? `Est. ${req.timeRemaining}` : 'As Scheduled',
      routeStats: req.timeRemaining ? `Time Remaining: ${req.timeRemaining}` : 'Corporate Scheduled Commute',
      etaBadge: req.timeRemaining || 'Scheduled',
    },
    assignedDriver: req.driver && req.driver.name ? {
      name: req.driver.name,
      phone: req.driver.phone || '',
      avatarUrl: req.driver.avatarUrl,
      vehicleText: req.driver.vehicleModel
        ? `${req.driver.vehicleModel}${req.driver.plateNumber ? ` · ${req.driver.plateNumber}` : ''}`
        : req.vehicle?.model
        ? `${req.vehicle.model}${req.vehicle.plateNumber ? ` · ${req.vehicle.plateNumber}` : ''}`
        : 'Assigned Vehicle',
    } : undefined,
    requestedBy: 'Transport Admin (Corporate Desk)',
    createdOn: 'Today, 10:30',
    businessPurpose: 'Executive Corporate Commute',
  };
}

/**
 * Maps an Active Journey to a full TransportationRequestItem
 */
export function mapActiveJourneyToItem(journey: ActiveJourneyItem): TransportationRequestItem {
  const cleanId = journey.id.replace(/^#/, '');

  const lifecycleTimeline: TimelineEvent[] = [
    {
      title: 'Driver Assigned',
      timestamp: journey.timeline.assignedTime,
      status: 'completed',
      description: 'Dedicated executive chauffeur allocated with vehicle inspection passed.',
    },
    {
      title: 'Arrived at Pickup',
      timestamp: journey.timeline.arrivedTime,
      status: 'completed',
      description: 'Vehicle stationed at pickup point with passenger onboard.',
    },
    {
      title: 'In Transit',
      timestamp: journey.timeline.inTransitTime,
      status: 'in_progress',
      description: `Active on arterial corridor. Speed: ${journey.currentSpeed} • Distance remaining: ${journey.distanceLeft}.`,
    },
    {
      title: 'Destination Drop-off',
      timestamp: journey.timeline.destinationEta,
      status: 'pending',
      description: `Estimated completion at ${journey.dropLocation}. Share destination verification code at drop-off.`,
    },
  ];

  return {
    id: cleanId,
    refCode: journey.tripCode.startsWith('#') ? journey.tripCode : `#${journey.tripCode}`,
    tripType: 'ACTIVE_TRANSIT',
    tripTypeDisplay: 'Live Active Transit',
    scheduledDateLabel: 'Today, In Transit',
    scheduledTripDate: 'Today, Ongoing',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'pickup_soon',
      text: 'In Transit',
      subtext: `ETA ${journey.estimatedArrival}`,
    },
    origin: {
      label: 'PICKUP',
      address: journey.pickupLocation,
      time: journey.timeline.inTransitTime,
    },
    destination: {
      label: 'DESTINATION',
      address: journey.dropLocation,
      time: journey.timeline.destinationEta,
    },
    vehicle: {
      name: journey.vehicleModel,
      plateNumber: journey.plateNumber,
      tier: 'Executive / Premium',
    },
    assignedDriver: journey.driver
      ? {
        name: journey.driver.name,
        phone: journey.driver.phone || '+91 80 4000 8899',
        vehicleText: `${journey.vehicleModel} • ${journey.plateNumber}`,
        avatarUrl: journey.driver.avatarUrl || undefined,
      }
      : {
        name: 'Professional Fleet Chauffeur',
        phone: '+91 80 4000 8899',
        vehicleText: `${journey.vehicleModel} • ${journey.plateNumber}`,
      },
    status: ORDER_STATUS.ONGOING,
    statusDisplay: 'In Transit',
    statusColor: 'green',
    lifecycleTimeline,
    journeyDetails: {
      pickupFullAddress: journey.pickupLocation,
      pickupTime: journey.timeline.inTransitTime,
      dropFullAddress: journey.dropLocation,
      dropTime: journey.timeline.destinationEta,
      routeStats: `${journey.distanceLeft} remaining • ${journey.currentSpeed}`,
      etaBadge: `${journey.estimatedArrival} left`,
    },
    requestedBy: 'Corporate Operations Control',
    createdOn: `Today, ${journey.timeline.assignedTime}`,
    businessPurpose: `Live Priority Journey (Verification Code: ${journey.otpCode})`,
  };
}

/**
 * Maps a Scheduled Departure to a full TransportationRequestItem
 */
export function mapScheduledDepartureToItem(dep: ScheduledDeparture): TransportationRequestItem {
  const upperStatus = (dep.status || '').toUpperCase();
  const isAssigned = upperStatus === ORDER_STATUS.DRIVER_ASSIGNED || upperStatus === 'ASSIGNED';
  const isPending = upperStatus === 'PENDING_ASSIGNMENT' || upperStatus === ORDER_STATUS.RECEIVED;

  const normalizedStatus: RequestStatus = isAssigned
    ? ORDER_STATUS.DRIVER_ASSIGNED
    : isPending
      ? ORDER_STATUS.RECEIVED
      : ORDER_STATUS.ACCEPTED;

  const statusColor: TransportationRequestItem['statusColor'] = isAssigned
    ? 'green'
    : isPending
      ? 'amber'
      : 'slate';

  const lifecycleTimeline: TimelineEvent[] = [
    {
      title: 'Booking Scheduled',
      timestamp: `${dep.timeSub}, ${dep.time}`,
      status: 'completed',
      description: 'Scheduled ride reservation confirmed in partner calendar.',
    },
    {
      title: 'Driver & Chauffeur Assignment',
      timestamp: isAssigned ? 'Assigned' : isPending ? 'Matching...' : 'Pending',
      status: isAssigned ? 'completed' : isPending ? 'in_progress' : 'pending',
      description: isAssigned && dep.driver
        ? `Matched with ${dep.driver.name} (${dep.driver.vehicleModel || dep.vehicleCategory} · ${dep.driver.plateNumber || 'Corporate Fleet'})`
        : isPending
          ? 'Dispatch desk actively matching nearest available chauffeur.'
          : 'Assignment will lock 30 minutes prior to scheduled pickup.',
    },
    {
      title: 'Vehicle En Route to Pickup',
      status: 'pending',
      description: `Driver will dispatch towards ${dep.pickupLocation}.`,
    },
    {
      title: 'Journey Drop-off',
      status: 'pending',
      description: `Destination drop-off at ${dep.dropLocation}.`,
    },
  ];

  return {
    id: dep.orderCode,
    refCode: dep.orderCode,
    tripType: 'SCHEDULED_DEPARTURE',
    tripTypeDisplay: 'Scheduled Executive Departure',
    scheduledDateLabel: `${dep.timeSub}, ${dep.time}`,
    scheduledTripDate: `${dep.timeSub}, ${dep.time}`,
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'upcoming',
      text: dep.time,
      subtext: dep.timeSub,
    },
    origin: {
      label: 'PICKUP',
      address: dep.pickupSub ? `${dep.pickupLocation}, ${dep.pickupSub}` : dep.pickupLocation,
      time: dep.time,
    },
    destination: {
      label: 'DESTINATION',
      address: dep.dropSub ? `${dep.dropLocation}, ${dep.dropSub}` : dep.dropLocation,
    },
    vehicle: {
      name: dep.vehicle?.model || dep.driver?.vehicleModel || dep.vehicleCategory,
      plateNumber: dep.vehicle?.plateNumber || dep.driver?.plateNumber,
      tier: dep.vehicle?.category || dep.vehicleCategory,
    },
    assignedDriver: dep.driver
      ? {
        name: dep.driver.name,
        phone: dep.driver.phone || '+91 80 4000 8899',
        vehicleText: `${dep.driver.vehicleModel || dep.vehicleCategory} · ${dep.driver.plateNumber || 'Corporate Fleet'}`,
        avatarUrl: dep.driver.avatarUrl,
      }
      : undefined,
    status: normalizedStatus,
    statusDisplay: dep.statusLabel,
    statusColor,
    lifecycleTimeline,
    journeyDetails: {
      pickupFullAddress: dep.pickupSub ? `${dep.pickupLocation}, ${dep.pickupSub}` : dep.pickupLocation,
      pickupTime: dep.time,
      dropFullAddress: dep.dropSub ? `${dep.dropLocation}, ${dep.dropSub}` : dep.dropLocation,
      dropTime: 'Scheduled',
      routeStats: `Scheduled Departure (${dep.vehicleCategory})`,
      etaBadge: dep.timeSub || 'Scheduled',
    },
    requestedBy: 'Corporate Operations Desk',
    createdOn: `${dep.timeSub}, 09:00`,
    businessPurpose: `Scheduled Departure (${dep.vehicleCategory})`,
  };
}
