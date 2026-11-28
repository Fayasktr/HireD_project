import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mapTripRequestToHistoryTrip } from '../components/trip-history/useTripHistory';
import { formatDurationMinutes } from '../components/trip-history/tripHistoryUtils';
import { TripAuditDrawer } from '../components/trip-history/TripAuditDrawer';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import * as tripRequestService from '../services/tripRequestService';
import type { TripRequestData } from '../services/tripRequestService';
import { useAuthStore } from '../store/useAuthStore';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const completedApiRecord: TripRequestData = {
  id: 'e348ecbd-5931-43ea-8e45-51ddc90b6cc6',
  code: 'ORD-261128-0004',
  status: 'COMPLETED',
  source: 'B2B_PORTAL',
  companyId: 'b9db46d8-3ef2-413d-862a-054f213a8e3d',
  companyName: 'Venkidesh',
  pickupAddress: 'Kathrikadavu, Kaloor, Kochi',
  pickupLatitude: 9.99,
  pickupLongitude: 76.29,
  dropAddress: 'Railway Marshalling Yard, Vyttila, Kochi',
  dropLatitude: 9.96,
  dropLongitude: 76.31,
  scheduledAt: '2026-11-28T19:10:00.000Z',
  vehicleType: 'PICKUP',
  vehicleMakeAndModel: 'Mahindra Bolero Pik-Up',
  vehicleNumber: 'KL-41-T-8821',
  category: 'DELIVERY',
  tripAmount: 610.5,
  estimatedAmount: 999,
  expenses: [
    {
      id: 'exp-1',
      type: 'FUEL',
      amount: 250,
      description: null,
    },
    {
      id: 'exp-2',
      type: 'PARKING',
      amount: 80,
      description: 'COK Airport cargo bay parking',
    },
  ],
  driverName: 'Vimal Kumar',
  createdAt: '2026-11-28T18:23:23.669Z',
  updatedAt: '2026-11-28T19:20:35.973Z',
};

describe('Trip History & Completed Trip Drawers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: 'test-token' });
  });

  it('maps tripAmount + sum(expenses) (ignoring estimatedAmount), driverName, category, and chronological milestones', () => {
    const mapped = mapTripRequestToHistoryTrip(completedApiRecord);

    expect(mapped.fareBase).toBe(610.5);
    expect(mapped.fareTotal).toBe(940.5); // 610.5 + 250 + 80
    expect(mapped.fareLabel).toBe('₹940.50');
    expect(mapped.driver.name).toBe('Vimal Kumar');
    expect(mapped.categoryDisplay).toBe('Delivery');
    expect(mapped.expenses).toEqual([
      { label: 'Fuel', amount: 250, note: undefined },
      { label: 'Parking', amount: 80, note: 'COK Airport cargo bay parking' },
    ]);
    expect(mapped.milestones.map((m) => m.event)).toEqual([
      'Trip Scheduled',
      'Trip Accepted',
      'Driver Assigned',
      'Trip Completed',
    ]);
  });

  it('formats durations under 60 mins in mins and >= 60 mins in hours', () => {
    expect(formatDurationMinutes(26)).toBe('26 mins');
    expect(formatDurationMinutes(60)).toBe('1h');
    expect(formatDurationMinutes(2804)).toBe('46h 44m');
  });

  it('renders redesigned TripAuditDrawer without redundant text and with clean fare & expenses', () => {
    const mapped = mapTripRequestToHistoryTrip({ ...completedApiRecord, etaMinutes: 2804 });
    render(<TripAuditDrawer trip={mapped} onClose={vi.fn()} />);

    expect(screen.getByText('Vehicle & Driver Details')).toBeInTheDocument();
    expect(screen.getByText('Trip Timeline')).toBeInTheDocument();
    expect(screen.getByText('Fare & Trip Expenses')).toBeInTheDocument();
    expect(screen.getByText('Vehicle Delivery · Yard to customer')).toBeInTheDocument();
    expect(screen.queryByText('46h 44m')).not.toBeInTheDocument();
    expect(screen.getByText('Vimal Kumar')).toBeInTheDocument();
    expect(screen.getByText('Fuel')).toBeInTheDocument();
    expect(screen.getByText('Parking')).toBeInTheDocument();
    expect(screen.getByText('COK Airport cargo bay parking')).toBeInTheDocument();
    expect(screen.getByText('₹610.50')).toBeInTheDocument();
    expect(screen.getByText('₹330.00')).toBeInTheDocument();
    expect(screen.getByText('₹940.50')).toBeInTheDocument();

    expect(screen.queryByText(/dual-admin verified/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/on schedule/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/COMMERCIAL/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/receipt scans & expense proof/i)).not.toBeInTheDocument();

    // Clicking Trip Completion Report opens the printable single-page preview modal
    fireEvent.click(screen.getByRole('button', { name: /trip completion report/i }));
    expect(screen.getByText('Trip Completion Report Preview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /print \/ save as pdf/i })).toBeInTheDocument();
  });

  it('renders Fare & Trip Expenses in RequestDetailsDrawer for COMPLETED trips', async () => {
    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: { tripRequest: completedApiRecord },
    });

    renderWithQuery(<RequestDetailsDrawer requestId={completedApiRecord.id} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Fare & Trip Expenses')).toBeInTheDocument();
    });

    expect(screen.getByText('₹610.50')).toBeInTheDocument();
    expect(screen.getByText('Fuel')).toBeInTheDocument();
    expect(screen.getByText('Parking')).toBeInTheDocument();
    expect(screen.getByText('COK Airport cargo bay parking')).toBeInTheDocument();
    expect(screen.getByText('₹330.00')).toBeInTheDocument();
    expect(screen.getByText('₹940.50')).toBeInTheDocument();
  });
});
