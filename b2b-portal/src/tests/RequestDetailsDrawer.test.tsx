import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import * as tripRequestService from '../services/tripRequestService';
import type { TripRequestData, GetTripRequestDetailsResponse } from '../services/tripRequestService';
import { useAuthStore } from '../store/useAuthStore';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function makeApiTripRequest(overrides: Partial<TripRequestData> = {}): TripRequestData {
  return {
    id: 'req-123',
    code: 'ORD-261127-0004',
    status: 'ONGOING',
    tripStatus: 'ONGOING',
    category: 'RETURN',
    source: 'B2B_PORTAL',
    companyId: 'comp-1',
    pickupAddress: 'Rail Nagar Rd, Vyttila, Kochi',
    pickupLatitude: 9.967,
    pickupLongitude: 76.318,
    dropAddress: 'Kathrikadavu, Kaloor, Kochi',
    dropLatitude: 9.992,
    dropLongitude: 76.292,
    vehicleType: 'SUV',
    scheduledAt: '2026-11-27T09:30:00.000Z',
    createdAt: '2026-11-27T04:15:00.000Z',
    updatedAt: '2026-11-27T04:15:00.000Z',
    vehicleMakeAndModel: 'Defender',
    vehicleNumber: 'KL-32-HF-7866',
    companyName: 'Acme Corp',
    driver: {
      fullName: 'Bharath OS',
      phone: '+919448822332',
    },
    ...overrides,
  };
}

describe('RequestDetailsDrawer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: 'test-token' });
    vi.spyOn(tripRequestService, 'getOrderDeliveryOtpApi').mockResolvedValue({
      orderId: 'req-123',
      orderCode: 'ORD-261127-0004',
      otpRequired: false,
      deliveryOtp: null,
      otpChannel: 'RECEIVER_OTP',
      category: 'RETURN',
      instructions: '',
    });
  });

  it('shows a loading skeleton while fetching and renders authoritative trip category without removed fields', async () => {
    let resolveDetails!: (value: GetTripRequestDetailsResponse) => void;
    const pendingPromise = new Promise<GetTripRequestDetailsResponse>((resolve) => {
      resolveDetails = resolve;
    });

    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockReturnValueOnce(pendingPromise);

    renderWithQuery(<RequestDetailsDrawer requestId="req-123" onClose={vi.fn()} />);

    // Loading skeleton should be visible before API responds, with no dummy data
    expect(screen.getByRole('status', { name: /loading trip details/i })).toBeInTheDocument();
    expect(screen.queryByText(/today, undefined/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/corporate fleet transport/i)).not.toBeInTheDocument();

    resolveDetails({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: {
        tripRequest: makeApiTripRequest({ category: 'RETURN' }),
      },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '#ORD-261127-0004 Details' })).toBeInTheDocument();
    });

    // Authoritative Trip Category (Delivery / Return) is shown
    expect(screen.getByText('Trip Category')).toBeInTheDocument();
    expect(screen.getByText('Return')).toBeInTheDocument();

    // Removed fields & header clutter are not rendered
    expect(screen.queryByText('Requested By')).not.toBeInTheDocument();
    expect(screen.queryByText('Business Purpose')).not.toBeInTheDocument();
    expect(screen.queryByText(/corporate fleet transport/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/today, undefined/i)).not.toBeInTheDocument();

    // Status is shown inside Request Information, not duplicated as a header pill
    expect(document.querySelector('.drawer-header .status-badge-pill')).toBeNull();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('renders Delivery under Trip Category for delivery trips', async () => {
    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: {
        tripRequest: makeApiTripRequest({ category: 'DELIVERY' }),
      },
    });

    renderWithQuery(<RequestDetailsDrawer requestId="req-123" onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Delivery')).toBeInTheDocument();
    });
  });
});
