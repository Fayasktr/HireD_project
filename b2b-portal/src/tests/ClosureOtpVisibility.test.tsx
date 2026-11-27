import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import type { ActiveTripItem } from '../components/active-trips/activeTripsTypes';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { RequestCard } from '../components/my-requests/RequestCard';
import { mapApiToRequestItem } from '../components/my-requests/myRequestsData';
import type { TransportationRequestItem } from '../components/my-requests/myRequestsTypes';
import * as tripRequestService from '../services/tripRequestService';
import { useAuthStore } from '../store/useAuthStore';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const baseActiveTrip: ActiveTripItem = {
  id: 'trip-req-1',
  tripCode: '#ORD-101',
  tripName: 'Vehicle Delivery',
  status: 'IN_TRANSIT',
  statusLabel: 'IN TRANSIT',
  etaDisplay: '15 mins',
  distanceLeftDisplay: '8.4 km',
  timeline: [
    { id: '1', time: 'Confirmed', label: '', status: 'completed', iconType: 'check' },
  ],
  vehicle: { model: 'Tata Ace', licensePlate: 'KL-07-AB-1234', category: 'MINI' },
  pickup: { title: 'Kochi Yard', subtitle: 'Ernakulam', type: 'pickup' },
  destination: { title: 'Thrissur Hub', subtitle: 'Thrissur', type: 'destination' },
  telemetry: {
    statusText: 'Moving',
    speed: '42 km/h',
    traffic: 'Light',
    telemetryStatus: 'OK',
    distanceLeftKm: 8.4,
    estimatedMinutes: 15,
  },
  driver: {
    id: 'drv-1',
    name: 'Ramesh Nair',
    rating: 4.8,
    role: 'Chauffeur',
    completedTrips: 40,
    phone: '+919876543210',
  },
  routeCoordinates: [[9.93, 76.26], [10.52, 76.21]],
  currentLocation: [9.95, 76.27],
  destinationLocation: [10.52, 76.21],
  originLocation: [9.93, 76.26],
  destinationName: 'Thrissur Hub',
};

function makeRequestItem(overrides: Partial<TransportationRequestItem>): TransportationRequestItem {
  return {
    id: 'req-otp-1',
    refCode: 'ORD-OTP-1',
    tripType: 'DELIVERY',
    tripTypeDisplay: 'Delivery',
    scheduledDateLabel: '26 Nov 2026',
    timingLabel: 'SCHEDULED PICKUP',
    origin: { label: 'ORIGIN', address: 'Kochi Yard' },
    destination: { label: 'DESTINATION', address: 'Ernakulam Hub' },
    vehicle: { name: 'Tata Ace', tier: 'Mini' },
    status: 'DRIVER_ASSIGNED',
    statusDisplay: 'Driver Assigned',
    statusColor: 'purple',
    assignedDriver: undefined,
    lifecycleTimeline: [],
    requestedBy: 'Acme Ops',
    createdOn: '26 Nov 2026',
    businessPurpose: 'Client vehicle delivery',
    journeyDetails: {
      pickupFullAddress: 'Kochi Yard',
      pickupTime: '10:00 AM',
      dropFullAddress: 'Ernakulam Hub',
      dropTime: '10:25 AM',
      routeStats: '12 km',
      etaBadge: '25 mins',
    },
    ...overrides,
  };
}

describe('Closure OTP Visibility across B2B Portal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'test-company-token',
      status: 'authenticated',
      isAuthenticated: true,
      company: {
        id: 'comp-1',
        companyName: 'Acme Logistics',
        contactEmail: 'ops@acme.com',
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  it('reveals and copies closure OTP on ActiveTripCard when clicking View Closure OTP', async () => {
    const otpSpy = vi.spyOn(tripRequestService, 'getOrderDeliveryOtpApi').mockResolvedValue({
      orderId: 'trip-req-1',
      orderCode: 'ORD-101',
      category: 'DELIVERY',
      otpRequired: true,
      otpChannel: 'RECEIVER_OTP',
      deliveryOtp: '482910',
      instructions: 'Provide this 6-digit OTP to the receiving consignee.',
    });

    renderWithQuery(<ActiveTripCard trip={baseActiveTrip} />);

    const viewBtn = screen.getByRole('button', { name: /View Closure OTP/i });
    fireEvent.click(viewBtn);

    await waitFor(() => {
      expect(otpSpy).toHaveBeenCalledWith('trip-req-1', 'test-company-token');
    });

    const copyPill = await screen.findByRole('button', { name: /Delivery OTP:\s*482910/i });
    fireEvent.click(copyPill);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('482910');
  });

  it('hides View Closure OTP button on ActiveTripCard when otpRequired is false', () => {
    renderWithQuery(
      <ActiveTripCard trip={{ ...baseActiveTrip, category: 'OTHER_WORKS', otpRequired: false }} />
    );

    expect(screen.queryByRole('button', { name: /View Closure OTP/i })).not.toBeInTheDocument();
  });

  it('shows Delivery OTP in RequestDetailsDrawer for assigned Delivery trips', async () => {
    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockRejectedValue(new Error('skip'));
    vi.spyOn(tripRequestService, 'getOrderDeliveryOtpApi').mockResolvedValue({
      orderId: 'req-otp-1',
      orderCode: 'ORD-OTP-1',
      category: 'DELIVERY',
      otpRequired: true,
      otpChannel: 'RECEIVER_OTP',
      deliveryOtp: '654321',
      instructions: 'Provide this 6-digit OTP to the receiving consignee.',
    });

    renderWithQuery(<RequestDetailsDrawer request={makeRequestItem({})} onClose={vi.fn()} />);

    expect(await screen.findByText('Delivery OTP')).toBeInTheDocument();
    expect(screen.getByText('654321')).toBeInTheDocument();
  });

  it('shows Yard Receiver OTP in RequestDetailsDrawer for Return trips', async () => {
    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockRejectedValue(new Error('skip'));
    vi.spyOn(tripRequestService, 'getOrderDeliveryOtpApi').mockResolvedValue({
      orderId: 'req-otp-2',
      orderCode: 'ORD-RET-2',
      category: 'RETURN',
      otpRequired: true,
      otpChannel: 'YARD_RECEIVER_OTP',
      deliveryOtp: '908172',
      instructions: 'Provide this 6-digit Yard Receiver OTP to verify vehicle return handover.',
    });

    renderWithQuery(
      <RequestDetailsDrawer
        request={makeRequestItem({
          id: 'req-otp-2',
          refCode: 'ORD-RET-2',
          status: 'ONGOING',
        })}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByText('Yard Receiver OTP')).toBeInTheDocument();
    expect(screen.getByText('908172')).toBeInTheDocument();
  });

  it('hides closure OTP in RequestDetailsDrawer when otpRequired is false for Other Works', () => {
    vi.spyOn(tripRequestService, 'getTripRequestByIdApi').mockRejectedValue(new Error('skip'));
    const otpSpy = vi.spyOn(tripRequestService, 'getOrderDeliveryOtpApi');

    renderWithQuery(
      <RequestDetailsDrawer
        request={makeRequestItem({
          id: 'req-otp-3',
          status: 'ONGOING',
          rawApiData: {
            id: 'req-otp-3',
            code: 'ORD-OTH-3',
            status: 'ONGOING',
            otpRequired: false,
            source: 'B2B_PORTAL',
            companyId: 'comp-1',
            tripType: 'OTHER_WORKS',
            pickupAddress: 'Kochi Yard',
            pickupLatitude: 9.93,
            pickupLongitude: 76.26,
            dropAddress: 'Ernakulam Hub',
            dropLatitude: 9.98,
            dropLongitude: 76.29,
            vehicleType: 'Mini',
          },
        })}
        onClose={vi.fn()}
      />
    );

    expect(otpSpy).not.toHaveBeenCalled();
    expect(screen.queryByText('Delivery OTP')).not.toBeInTheDocument();
    expect(screen.queryByText('Yard Receiver OTP')).not.toBeInTheDocument();
  });

  it('displays trip category badge and parsed tripAmout on RequestCard', () => {
    const mapped = mapApiToRequestItem({
      id: 'req-amt-1',
      code: 'ORD-261126-0002',
      status: 'HELD_FOR_CREDIT_APPROVAL',
      source: 'B2B_PORTAL',
      companyId: 'comp-1',
      tripType: 'DELIVERY',
      category: 'DELIVERY',
      tripAmout: '52000',
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.96,
      pickupLongitude: 76.29,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.99,
      dropLongitude: 76.28,
      vehicleType: 'MANUAL',
      vehicleMakeAndModel: 'Maruti Ertiga Tour',
      vehicleNumber: 'KL-07-DE-5520',
      createdAt: '2026-11-25T19:11:46.148Z',
      updatedAt: '2026-11-26T15:18:09.262Z',
    });

    renderWithQuery(<RequestCard request={mapped} onSelect={vi.fn()} />);

    expect(screen.getByText('Delivery')).toBeInTheDocument();
    expect(screen.getAllByText(/₹52,000/).length).toBeGreaterThan(0);
  });

  it('shows Est. fare before acceptance, Accepted Amount after acceptance, and hides pill when both are null', () => {
    const baseApi = {
      id: 'req-stage-1',
      code: 'ORD-STAGE-1',
      source: 'B2B_PORTAL',
      companyId: 'comp-1',
      tripType: 'DELIVERY',
      category: 'DELIVERY',
      pickupAddress: 'Kochi Yard',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Ernakulam Hub',
      dropLatitude: 9.98,
      dropLongitude: 76.29,
      vehicleType: 'Mini',
      createdAt: '2026-11-26T10:00:00.000Z',
      updatedAt: '2026-11-26T10:00:00.000Z',
    };

    const preAccept = mapApiToRequestItem({
      ...baseApi,
      status: 'RECEIVED',
      estimatedAmount: '575',
      tripAmount: null,
    });
    const { rerender } = renderWithQuery(<RequestCard request={preAccept} onSelect={vi.fn()} />);
    expect(screen.getByText('Estimated Fare')).toBeInTheDocument();
    expect(screen.getByText('₹575')).toBeInTheDocument();

    const accepted = mapApiToRequestItem({
      ...baseApi,
      status: 'ACCEPTED',
      estimatedAmount: '575',
      tripAmount: '650',
    });
    rerender(<RequestCard request={accepted} onSelect={vi.fn()} />);
    expect(screen.getByText('Accepted Amount')).toBeInTheDocument();
    expect(screen.getByText('₹650')).toBeInTheDocument();

    const noAmountCompleted = mapApiToRequestItem({
      ...baseApi,
      status: 'COMPLETED',
      estimatedAmount: null,
      tripAmount: null,
    });
    rerender(<RequestCard request={noAmountCompleted} onSelect={vi.fn()} />);
    expect(screen.queryByText('Total Trip Amount')).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });
});
