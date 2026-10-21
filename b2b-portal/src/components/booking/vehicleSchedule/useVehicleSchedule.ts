import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getVehicleScheduledTripsApi,
  type TripRequestData,
} from '../../../services/tripRequestService';
import { format12HourTime, formatDisplayDate, type FormattedTimeResult } from './timeUtils';

export interface UseVehicleScheduleOptions {
  vehicleId: string;
  date: string;
  currentSelectedTime?: string;
  limit?: number;
}

export interface UseVehicleScheduleReturn {
  page: number;
  setPage: (page: number | ((prev: number) => number)) => void;
  limit: number;
  tripRequests: TripRequestData[];
  total: number;
  totalPages: number;
  formattedDate: string;
  conflictingTrip: TripRequestData | null;
  conflictingTripTime: FormattedTimeResult | null;
  selectedTimeParsed: FormattedTimeResult | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  refetch: () => void;
}

/**
 * Custom hook providing paginated trip requests for a specific vehicle and date,
 * along with conflict detection against user's chosen reporting time.
 * Single Responsibility: Data querying, pagination state, and schedule conflict calculation.
 */
export function useVehicleSchedule({
  vehicleId,
  date,
  currentSelectedTime,
  limit = 5,
}: UseVehicleScheduleOptions): UseVehicleScheduleReturn {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['vehicleScheduledTrips', vehicleId, date, page, limit],
    queryFn: () => getVehicleScheduledTripsApi({ vehicleId, date, page, limit }),
    enabled: Boolean(vehicleId && date),
    staleTime: 15 * 1000,
  });

  const tripRequests: TripRequestData[] = data?.data?.tripRequests || [];
  const pagination = data?.data?.pagination || {
    total: 0,
    page: 1,
    limit,
    totalPages: 1,
  };

  const total = pagination.total;
  const totalPages = Math.max(pagination.totalPages, 1);
  const formattedDate = formatDisplayDate(date);

  // Parse user's selected time for conflict comparison
  const selectedTimeParsed = currentSelectedTime
    ? format12HourTime(currentSelectedTime)
    : null;

  // Identify direct conflicts (exact same 24-hour hour & minute)
  const foundConflict = selectedTimeParsed
    ? tripRequests.find((t) => {
        const tripTime = format12HourTime(t.scheduledAt);
        return tripTime.time24 === selectedTimeParsed.time24;
      })
    : null;

  const conflictingTrip = foundConflict || null;

  const conflictingTripTime = conflictingTrip
    ? format12HourTime(conflictingTrip.scheduledAt)
    : null;

  return {
    page,
    setPage,
    limit,
    tripRequests,
    total,
    totalPages,
    formattedDate,
    conflictingTrip,
    conflictingTripTime,
    selectedTimeParsed,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  };
}
