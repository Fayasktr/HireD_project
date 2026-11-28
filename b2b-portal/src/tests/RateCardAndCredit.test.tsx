import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PriceChartTable } from '../components/rate-card/PriceChartTable';
import { CreditLimitCard } from '../components/dashboard/CreditLimitCard';
import { BookingSummarySidebar } from '../components/booking/BookingSummarySidebar';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { RateCardPage } from '../pages/RateCardPage';
import { TripHistoryPage } from '../pages/TripHistoryPage';
import { useAuthStore } from '../store/useAuthStore';
import { rateCardService, type ClientRateCard } from '../services/rateCardService';
import { createTripRequestApi } from '../services/tripRequestService';
import { tokenStorage } from '../services/tokenStorage';
import { resolveRouteTitle } from '../config/routeRegistry';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

function renderWithProviders(ui: React.ReactElement, initialRoute = '/rate-card') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Rate Card, Live Fare Estimator & Revolving Credit', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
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
  });

  it('resolves /rate-card route title to Rate Card', () => {
    expect(resolveRouteTitle('/rate-card')).toBe('Rate Card');
  });

  it('renders custom company rate card with Slab + Excess Km, flat rate, and open-ended band', () => {
    const mockChart: ClientRateCard = {
      id: 'chart-1',
      name: 'Acme Custom Tariff',
      companyId: 'comp-1',
      isDefault: false,
      source: 'COMPANY_CUSTOM',
      pricingMode: 'EXCESS_KM',
      currency: 'INR',
      effectiveFrom: '2026-11-26T00:00:00.000Z',
      bands: [
        { id: 'b1', minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
        { id: 'b2', minDistanceKm: 10, maxDistanceKm: 15, baseFare: 400, ratePerKm: 0 },
        { id: 'b3', minDistanceKm: 15, maxDistanceKm: null, baseFare: 400, ratePerKm: 20 },
      ],
    };

    render(<PriceChartTable rateCard={mockChart} />);

    expect(screen.getByText('Acme Custom Tariff')).toBeInTheDocument();
    expect(screen.getByText('Custom Company Rate')).toBeInTheDocument();
    expect(screen.getByText('Slab + Excess Km')).toBeInTheDocument();
    expect(screen.getByText('0 – <10 km')).toBeInTheDocument();
    expect(screen.getByText('15 km & above')).toBeInTheDocument();
    expect(screen.getAllByText('Flat Rate')).toHaveLength(2);
    expect(screen.getByText('₹20 / km above 15 km')).toBeInTheDocument();
    expect(screen.getByText(/no night surcharges/i)).toBeInTheDocument();
  });

  it('renders Standard Global Rate badge and empty state when RateCardPage receives null', async () => {
    vi.spyOn(rateCardService, 'getCreditStatus').mockResolvedValue({
      companyId: 'comp-1',
      creditLimit: 50000,
      usedCredit: 10000,
      reservedCredit: 5000,
      availableCredit: 35000,
      isCreditExceeded: false,
    });
    vi.spyOn(rateCardService, 'getRateCard').mockResolvedValue(null);

    const { container } = renderWithProviders(<RateCardPage />);

    await waitFor(() => {
      expect(screen.getByText('No Active Rate Card Published')).toBeInTheDocument();
    });
    expect(container.querySelector('.dashboard-shell')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-main-area')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-content-container')).toBeInTheDocument();
    expect(screen.getByText('Revolving Credit Limit')).toBeInTheDocument();
    expect(screen.getByText('₹50,000')).toBeInTheDocument();
    expect(screen.getByText('₹35,000')).toBeInTheDocument();
  });

  it('guards CreditLimitCard when creditLimit is 0 without NaN% or exceeded bar', async () => {
    vi.spyOn(rateCardService, 'getCreditStatus').mockResolvedValue({
      companyId: 'comp-1',
      creditLimit: 0,
      usedCredit: 0,
      reservedCredit: 0,
      availableCredit: 0,
      isCreditExceeded: false,
    });

    renderWithProviders(<CreditLimitCard />);

    await waitFor(() => {
      expect(screen.getByText('No credit limit configured')).toBeInTheDocument();
    });
    expect(screen.getByText('Not Set')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('renders live fare estimate, road distance/ETA, and Credit Hold warning in BookingSummarySidebar', async () => {
    const estimateSpy = vi.spyOn(rateCardService, 'estimateTripFare').mockResolvedValue({
      chartId: 'chart-2',
      chartName: 'Progressive Tariff',
      companyId: null,
      isDefault: true,
      source: 'GLOBAL_DEFAULT',
      pricingMode: 'PROGRESSIVE',
      currency: 'INR',
      distanceKm: 78.4,
      etaMinutes: 95,
      matchedBand: { id: 'b3', minDistanceKm: 20, maxDistanceKm: null, baseFare: 0, ratePerKm: 15 },
      breakdown: {
        baseFare: 300,
        ratePerKm: 15,
        distanceKm: 78.4,
        billableKm: 78.4,
        distanceFare: 1076,
        estimatedTotal: 1376,
        tiers: [
          { minDistanceKm: 0, maxDistanceKm: 10, billableKm: 10, baseFare: 300, ratePerKm: 0, tierTotal: 300 },
          { minDistanceKm: 10, maxDistanceKm: 20, billableKm: 10, baseFare: 0, ratePerKm: 20, tierTotal: 200 },
          { minDistanceKm: 20, maxDistanceKm: null, billableKm: 58.4, baseFare: 0, ratePerKm: 15, tierTotal: 876 },
        ],
      },
      estimatedFare: 1376,
      creditCheck: {
        creditLimit: 50000,
        usedCredit: 45000,
        reservedCredit: 4600,
        availableCredit: 400,
        wouldExceedCredit: true,
      },
    });

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        pickupCoords={{ lat: 9.93124, lng: 76.26734 }}
        destinationLocation="Thrissur Hub"
        destinationCoords={{ lat: 10.52764, lng: 76.21444 }}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('₹1,376')).toBeInTheDocument();
    });
    expect(estimateSpy).toHaveBeenCalledWith(
      {
        pickupLat: 9.9312,
        pickupLng: 76.2673,
        dropLat: 10.5276,
        dropLng: 76.2144,
      },
      expect.any(AbortSignal)
    );
    expect(screen.getByText('78.4 km')).toBeInTheDocument();
    expect(screen.getByText('Est. 1 hr 35 mins')).toBeInTheDocument();
    expect(screen.queryByText(/progressive tier/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/final bill uses verified odometer km/i)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/Operations Admin approval/i);
    expect(screen.getByRole('button', { name: /Submit Driver Request/i })).not.toBeDisabled();
  });

  it('builds coordinate-based and legacy distanceKm /estimate URLs', () => {
    const coordUrl = API_ENDPOINTS.RATE_CARD.ESTIMATE({
      pickupLat: 9.9312,
      pickupLng: 76.2673,
      dropLat: 10.5276,
      dropLng: 76.2144,
    });
    expect(coordUrl).toContain('pickupLat=9.9312');
    expect(coordUrl).toContain('pickupLng=76.2673');
    expect(coordUrl).toContain('dropLat=10.5276');
    expect(coordUrl).toContain('dropLng=76.2144');

    const legacyUrl = API_ENDPOINTS.RATE_CARD.ESTIMATE(14.8);
    expect(legacyUrl).toContain('distanceKm=14.8');
  });

  it('shows calculating state while loading and falls back to Haversine when /estimate returns null', async () => {
    let resolveEstimate!: (value: null) => void;
    vi.spyOn(rateCardService, 'estimateTripFare').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEstimate = resolve;
        })
    );

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        pickupCoords={{ lat: 9.9312, lng: 76.2673 }}
        destinationLocation="Thrissur Hub"
        destinationCoords={{ lat: 10.5276, lng: 76.2144 }}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText('Calculating route...')).toBeInTheDocument();

    resolveEstimate(null);

    await waitFor(() => {
      expect(screen.getByText('Fare estimate unavailable')).toBeInTheDocument();
    });
    expect(screen.getByText(/^~\d+(\.\d+)? km$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit Driver Request/i })).not.toBeDisabled();
  });

  it('waits for map pins before calling /estimate when only text addresses are entered', () => {
    const estimateSpy = vi.spyOn(rateCardService, 'estimateTripFare').mockResolvedValue(null);

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        destinationLocation="Thrissur Hub"
        onSubmit={vi.fn()}
      />
    );

    expect(estimateSpy).not.toHaveBeenCalled();
    expect(screen.getAllByText(/Select map pins for route & fare estimate/i)).toHaveLength(2);
  });

  it('calls coordinate /estimate endpoint for identical coordinates and formats query params', async () => {
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('test-company-token');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            chartId: 'chart-1',
            chartName: 'Standard',
            companyId: null,
            isDefault: true,
            source: 'GLOBAL_DEFAULT',
            pricingMode: 'EXCESS_KM',
            currency: 'INR',
            distanceKm: 0,
            etaMinutes: 0,
            matchedBand: { id: 'b1', minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
            breakdown: {
              baseFare: 300,
              ratePerKm: 0,
              distanceKm: 0,
              billableKm: 0,
              distanceFare: 0,
              estimatedTotal: 300,
            },
            estimatedFare: 300,
            creditCheck: {
              creditLimit: 50000,
              usedCredit: 0,
              reservedCredit: 0,
              availableCredit: 50000,
              wouldExceedCredit: false,
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        pickupCoords={{ lat: 9.9312, lng: 76.2673 }}
        destinationLocation="Kochi Yard Gate 2"
        destinationCoords={{ lat: 9.9312, lng: 76.2673 }}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('₹300')).toBeInTheDocument();
    });
    expect(screen.getByText('0 km')).toBeInTheDocument();
    expect(screen.getByText('Est. 0 mins')).toBeInTheDocument();

    const estimateCall = fetchSpy.mock.calls.find(([url]) =>
      String(url).includes('/api/v1/company/rate-card/estimate')
    );
    expect(estimateCall).toBeDefined();
    expect(String(estimateCall?.[0])).toContain(
      '/api/v1/company/rate-card/estimate?pickupLat=9.9312&pickupLng=76.2673&dropLat=9.9312&dropLng=76.2673'
    );
  });

  it('displays proactive available credit in BookingSummarySidebar before route coordinates are selected', async () => {
    vi.spyOn(rateCardService, 'getCreditStatus').mockResolvedValue({
      companyId: 'comp-1',
      creditLimit: 50000,
      usedCredit: 10000,
      reservedCredit: 5000,
      availableCredit: 35000,
      isCreditExceeded: false,
    });

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation=""
        destinationLocation=""
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('₹35,000')).toBeInTheDocument();
    });
    expect(screen.getByText('Available Credit')).toBeInTheDocument();
    expect(screen.getByText('of ₹50,000 limit')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows proactive credit-hold alert in BookingSummarySidebar when credit limit is already reached without route coordinates', async () => {
    vi.spyOn(rateCardService, 'getCreditStatus').mockResolvedValue({
      companyId: 'comp-1',
      creditLimit: 50000,
      usedCredit: 45000,
      reservedCredit: 5000,
      availableCredit: 0,
      isCreditExceeded: true,
    });

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        destinationLocation="Thrissur Hub"
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/credit limit is currently reached/i);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/Operations Admin approval/i);
    expect(screen.getByRole('button', { name: /Submit Driver Request/i })).not.toBeDisabled();
  });

  it('navigates to /rate-card when clicking Rate Card in sidebar from another page', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/trip-history']}>
          <Routes>
            <Route path="/trip-history" element={<TripHistoryPage />} />
            <Route path="/rate-card" element={<div>Rate Card Destination</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Rate Card/i }));

    await waitFor(() => {
      expect(screen.getByText('Rate Card Destination')).toBeInTheDocument();
    });
  });

  it('applies green (<75%), amber (75-99%), and red (>=100%) progress bar colors on CreditLimitCard', async () => {
    const getCreditSpy = vi.spyOn(rateCardService, 'getCreditStatus');

    // < 75% (50%) -> green
    getCreditSpy.mockResolvedValueOnce({
      companyId: 'comp-1',
      creditLimit: 100000,
      usedCredit: 40000,
      reservedCredit: 10000,
      availableCredit: 50000,
      isCreditExceeded: false,
    });
    const { unmount } = renderWithProviders(<CreditLimitCard />);
    const greenBar = await screen.findByRole('progressbar');
    expect(greenBar.firstElementChild).toHaveClass('bg-emerald-500');
    unmount();

    // 75-99.9% (99.7% with ₹300 remaining) -> amber and must show 99.7% Utilized, not 100%
    getCreditSpy.mockResolvedValueOnce({
      companyId: 'comp-1',
      creditLimit: 100000,
      usedCredit: 53000,
      reservedCredit: 46700,
      availableCredit: 300,
      isCreditExceeded: false,
    });
    const amberRender = renderWithProviders(<CreditLimitCard />);
    const amberBar = await screen.findByRole('progressbar');
    expect(amberBar.firstElementChild).toHaveClass('bg-amber-500');
    expect(screen.getByText('99.7% Utilized')).toBeInTheDocument();
    amberRender.unmount();

    // >= 100% -> red
    getCreditSpy.mockResolvedValueOnce({
      companyId: 'comp-1',
      creditLimit: 100000,
      usedCredit: 90000,
      reservedCredit: 15000,
      availableCredit: -5000,
      isCreditExceeded: true,
    });
    renderWithProviders(<CreditLimitCard />);
    const redBar = await screen.findByRole('progressbar');
    expect(redBar.firstElementChild).toHaveClass('bg-rose-500');
  });

  it('renders explanatory Credit Hold banner with creditHeldReason in RequestDetailsDrawer', () => {
    renderWithProviders(
      <RequestDetailsDrawer
        request={{
          id: 'req-hold-1',
          refCode: 'ORD-HOLD-1',
          tripType: 'DELIVERY',
          tripTypeDisplay: 'Delivery',
          scheduledDateLabel: '26 Nov 2026',
          timingLabel: 'SCHEDULED PICKUP',
          origin: { label: 'ORIGIN', address: 'Kochi Yard' },
          destination: { label: 'DESTINATION', address: 'Ernakulam Hub' },
          vehicle: { name: 'Tata Ace', tier: 'Mini' },
          status: 'HELD_FOR_CREDIT_APPROVAL',
          statusDisplay: 'Credit Hold',
          statusColor: 'amber',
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
          rawApiData: {
            id: 'req-hold-1',
            code: 'ORD-HOLD-1',
            status: 'HELD_FOR_CREDIT_APPROVAL',
            isCreditHeld: true,
            creditHeldReason: 'Order exceeds available revolving credit limit',
            source: 'B2B_PORTAL',
            companyId: 'comp-1',
            tripType: 'DELIVERY',
            pickupAddress: 'Kochi Yard',
            pickupLatitude: 9.9312,
            pickupLongitude: 76.2673,
            dropAddress: 'Ernakulam Hub',
            dropLatitude: 9.9816,
            dropLongitude: 76.2999,
            vehicleType: 'Mini',
          },
        }}
        onClose={vi.fn()}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Order Held for Credit Approval');
    expect(alert).toHaveTextContent('Order exceeds available revolving credit limit');
  });

  it('includes estimatedAmount in createTripRequestApi POST payload when provided', async () => {
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('test-company-token');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          statusCode: 201,
          message: 'Created',
          data: { tripRequest: { id: 'ord-est-1', code: 'ORD-EST-1', status: 'RECEIVED' } },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } }
      )
    );

    await createTripRequestApi({
      category: 'DELIVERY',
      pickupAddress: 'Kochi Yard',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      dropAddress: 'Ernakulam Hub',
      dropLatitude: 9.9816,
      dropLongitude: 76.2999,
      distance: 10,
      eta: 20,
      estimatedAmount: 575,
      date: '2026-12-05',
      time: '10:30',
      vehicleId: 'veh-1',
      draft: false,
    });

    const [, init] = fetchSpy.mock.calls[0];
    const sentBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    expect(sentBody.estimatedAmount).toBe(575);
    expect(sentBody.category).toBe('DELIVERY');
    expect('tripType' in sentBody).toBe(false);
  });

  it('displays rounded whole-rupee estimated fare without decimals in BookingSummarySidebar', async () => {
    vi.spyOn(rateCardService, 'estimateTripFare').mockResolvedValue({
      chartId: 'chart-3',
      chartName: 'Standard Tariff',
      companyId: null,
      isDefault: true,
      source: 'GLOBAL_DEFAULT',
      pricingMode: 'EXCESS_KM',
      currency: 'INR',
      distanceKm: 0.31,
      etaMinutes: 1,
      matchedBand: { id: 'b1', minDistanceKm: 0, maxDistanceKm: null, baseFare: 600, ratePerKm: 25 },
      breakdown: {
        baseFare: 600,
        ratePerKm: 25,
        distanceKm: 0.31,
        billableKm: 0.31,
        distanceFare: 7.75,
        estimatedTotal: 607.75,
      },
      estimatedFare: 607.75,
      creditCheck: {
        creditLimit: 50000,
        usedCredit: 0,
        reservedCredit: 0,
        availableCredit: 50000,
        wouldExceedCredit: false,
      },
    });

    renderWithProviders(
      <BookingSummarySidebar
        reportingDate="2026-11-28"
        reportingTime="10:00"
        pickupLocation="Kochi Yard"
        pickupCoords={{ lat: 9.9312, lng: 76.2673 }}
        destinationLocation="Ernakulam Hub"
        destinationCoords={{ lat: 9.9816, lng: 76.2999 }}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('₹608')).toBeInTheDocument();
    });
    expect(screen.queryByText(/607\.75/)).not.toBeInTheDocument();
  });
});
