import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookDriverPage } from '@/pages/BookDriverPage';
import { useAuthStore } from '@/store/useAuthStore';
import { tokenStorage } from '@/services/tokenStorage';
import { useToastStore } from '@/store/useToastStore';

vi.mock('@/components/booking/LocationPickerModal', () => ({
  LocationPickerModal: ({
    isOpen,
    title,
    pointType,
    onConfirm,
    onClose,
  }: {
    isOpen: boolean;
    title: string;
    pointType: 'pickup' | 'destination';
    onConfirm: (loc: { address: string; lat: number; lng: number }) => void;
    onClose: () => void;
  }) => {
    if (!isOpen) return null;
    const defaultLoc =
      pointType === 'pickup'
        ? { address: 'Kakkanad Yard Gate 1', lat: 10.0159, lng: 76.3419 }
        : { address: 'Edappally Showroom', lat: 10.0261, lng: 76.3125 };
    return (
      <div role="dialog" aria-label={title}>
        <button
          type="button"
          onClick={() => {
            onConfirm(defaultLoc);
            onClose();
          }}
        >
          Confirm {pointType} location
        </button>
      </div>
    );
  },
}));

const TWO_VEHICLES = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    makeAndModel: 'Toyota Innova Crysta',
    registrationNumber: 'KL-01-AA-1111',
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    vehicleType: 'suv',
    isAvailable: true,
    status: 'available',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    makeAndModel: 'Honda City',
    registrationNumber: 'KL-01-BB-2222',
    transmission: 'MANUAL',
    fuelType: 'PETROL',
    vehicleType: 'sedan',
    isAvailable: true,
    status: 'available',
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getFutureDateStr(): string {
  const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const y = future.getFullYear();
  const m = String(future.getMonth() + 1).padStart(2, '0');
  const d = String(future.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function renderBookDriverPage(initialEntry = '/book-driver') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <BookDriverPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('BookDriverPage — Section 4.8 Trip Categories', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    useToastStore.getState().clearToasts();

    tokenStorage.setAccessToken('test-jwt-token', 900);
    useAuthStore.setState({
      status: 'authenticated',
      isAuthenticated: true,
      accessToken: 'test-jwt-token',
      user: {
        id: 'usr-1',
        email: 'ops@apex.local',
        companyName: 'Apex Freight Logistics',
        role: 'COMPANY_ADMIN',
      },
      company: {
        id: 'cmp-1',
        companyName: 'Apex Freight Logistics',
        contactEmail: 'ops@apex.local',
      },
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function setupFetchMock(options?: {
    vehicles?: typeof TWO_VEHICLES;
    onCreateOrder?: (body: Record<string, unknown>) => unknown;
  }) {
    const vehiclesList = options?.vehicles ?? TWO_VEHICLES;
    const submittedBodies: Array<Record<string, unknown>> = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/api/v1/company/vehicles')) {
        return jsonResponse({ success: true, data: { vehicles: vehiclesList } });
      }
      if (url.includes('/api/v1/company/work-type-templates')) {
        return jsonResponse({
          success: true,
          data: {
            templates: [
              {
                id: 'tpl-1',
                name: 'Workshop Service',
                description: null,
                checklistItems: [{ id: 'chk-1', label: 'Collect job card photo', required: false }],
                otpRequired: false,
                yardRuleRequired: true,
                isActive: true,
              },
            ],
          },
        });
      }
      if (url.includes('/api/v1/company/trip-requests/drafts')) {
        if (method === 'POST') {
          const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
          submittedBodies.push(parsedBody);
          return jsonResponse({
            success: true,
            statusCode: 201,
            data: {
              tripRequest: {
                id: 'draft-server-1',
                code: 'DFT-9001',
                status: 'DRAFT',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                tripType: 'POINT_TO_POINT',
                pickupAddress: parsedBody.pickupAddress,
                pickupLatitude: parsedBody.pickupLatitude,
                pickupLongitude: parsedBody.pickupLongitude,
                dropAddress: parsedBody.dropAddress,
                dropLatitude: parsedBody.dropLatitude,
                dropLongitude: parsedBody.dropLongitude,
                vehicleId: parsedBody.vehicleId,
                vehicleType: 'suv',
                notes: parsedBody.notes,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          });
        }
        return jsonResponse({
          success: true,
          data: {
            drafts: [],
            pagination: { total: 0, page: 1, limit: 5, totalPages: 1 },
          },
        });
      }
      if (url.includes('/api/v1/company/badge-counts')) {
        return jsonResponse({ success: true, data: { pendingRequestsCount: 0 } });
      }
      if (url.endsWith('/api/v1/company/trip-requests') && method === 'POST') {
        const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        submittedBodies.push(parsedBody);
        const overrideResp = options?.onCreateOrder?.(parsedBody);
        return jsonResponse(
          overrideResp || {
            success: true,
            statusCode: 201,
            message: 'Created',
            data: {
              tripRequest: {
                id: 'ord-1',
                code: 'ORD-5001',
                status: 'RECEIVED',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                tripType: 'POINT_TO_POINT',
                pickupAddress: parsedBody.pickupAddress,
                pickupLatitude: parsedBody.pickupLatitude,
                pickupLongitude: parsedBody.pickupLongitude,
                dropAddress: parsedBody.dropAddress,
                dropLatitude: parsedBody.dropLatitude,
                dropLongitude: parsedBody.dropLongitude,
                vehicleId: parsedBody.vehicleId,
                vehicleType: 'suv',
                notes: parsedBody.note,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          },
          201
        );
      }
      return jsonResponse({
        success: true,
        data: { tripRequests: [], pagination: { total: 0, page: 1, limit: 5, totalPages: 1 } },
      });
    }) as unknown as typeof fetch;

    return { submittedBodies };
  }

  async function fillCommonRouteAndSchedule() {
    fireEvent.click(
      screen.getByLabelText(/PARTNER YARD PICKUP|COLLECTION POINT PICKUP|HANDOVER PICKUP|SERVICE PICKUP/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Confirm pickup location/i }));

    fireEvent.click(
      screen.getByLabelText(/DELIVERY DESTINATION|PARTNER RETURN YARD|SWAP DESTINATION|WORK \/ SERVICE DESTINATION/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Confirm destination location/i }));
    fireEvent.change(screen.getByLabelText(/REPORTING DATE/i), {
      target: { value: getFutureDateStr() },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING TIME/i), {
      target: { value: '14:30' },
    });

    const primarySelect = document.getElementById('vehicle-selection-input') as HTMLSelectElement;
    fireEvent.change(primarySelect, {
      target: { value: TWO_VEHICLES[0].id },
    });

    fireEvent.change(screen.getByLabelText(/CONTACT PERSON NAME/i), {
      target: { value: 'Arjun Menon' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '9845011223' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT EMAIL/i), {
      target: { value: 'receiver@company.com' },
    });
  }

  it('defaults to Delivery and updates labels cleanly for Return with Yard Receiver contact', async () => {
    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    const deliveryRadio = await screen.findByRole('radio', { name: /Delivery/i });
    expect(deliveryRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('PARTNER YARD PICKUP')).toBeInTheDocument();
    expect(screen.getByText('DELIVERY DESTINATION')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Return/i }));

    expect(screen.getByText('COLLECTION POINT PICKUP')).toBeInTheDocument();
    expect(screen.getByText('PARTNER RETURN YARD')).toBeInTheDocument();
    expect(screen.getByText('2. Yard Receiver Contact')).toBeInTheDocument();

    await fillCommonRouteAndSchedule();
    fireEvent.change(screen.getByLabelText(/CONTACT PERSON NAME/i), {
      target: { value: 'Ramesh Yard Supervisor' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '+91 98450 11223' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => expect(submittedBodies).toHaveLength(1));
    expect(submittedBodies[0].contactName).toBe('Ramesh Yard Supervisor');
    expect(submittedBodies[0].contactPhone).toBe('+919845011223');
    expect(submittedBodies[0].category).toBe('RETURN');
    expect(submittedBodies[0].otpRequired).toBe(true);
    expect(submittedBodies[0].yardRuleRequired).toBe(true);
  });

  it('allows Vehicle Change with 1 saved vehicle by toggling second vehicle to Enter New Vehicle', async () => {
    setupFetchMock({ vehicles: [TWO_VEHICLES[0]] });
    renderBookDriverPage();

    const vehicleChangeRadio = await screen.findByRole('radio', { name: /Vehicle Change/i });
    fireEvent.click(vehicleChangeRadio);

    expect(
      screen.queryByText(/At least 2 fleet vehicles are required for a Vehicle Change trip/i)
    ).not.toBeInTheDocument();

    const secondTabList = screen.getByRole('tablist', { name: /Second vehicle entry mode/i });
    expect(secondTabList).toBeInTheDocument();
  });

  it('allows optional Other Works workType, lets users add custom checklist steps even after selecting a preset, and submits cleanly', async () => {
    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    const otherWorksRadio = await screen.findByRole('radio', { name: /Other Works/i });
    fireEvent.click(otherWorksRadio);

    await fillCommonRouteAndSchedule();

    // Work type is optional; add a custom checklist step without selecting a work type
    fireEvent.click(screen.getByRole('button', { name: /Add Step/i }));
    const stepInput = screen.getByPlaceholderText(/Step 1 instruction/i);
    fireEvent.change(stepInput, { target: { value: 'Upload fuel bill' } });
    expect(screen.getByRole('option', { name: 'Photo (driver captures at trip start)' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Step 1 type' }), { target: { value: 'photo' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => expect(submittedBodies).toHaveLength(1));
    expect(submittedBodies[0].category).toBe('OTHER_WORKS');
    expect(submittedBodies[0].workType).toBeUndefined();
    expect(submittedBodies[0].otpRequired).toBe(false);
    expect(submittedBodies[0].yardRuleRequired).toBe(false);
    expect(submittedBodies[0].customChecklistConfig).toEqual([
      expect.objectContaining({ label: 'Upload fuel bill', type: 'photo', required: true }),
    ]);

    // Dismiss modal and verify selecting an admin preset still allows adding custom checklist steps
    const closeBtn = await screen.findByRole('button', { name: /Book Another Driver|Done|Close/i });
    fireEvent.click(closeBtn);

    fireEvent.click(await screen.findByRole('radio', { name: /Other Works/i }));
    await fillCommonRouteAndSchedule();

    const workshopBtn = await screen.findByRole('button', { name: 'Workshop Service' });
    fireEvent.click(workshopBtn);
    expect(await screen.findByDisplayValue('Collect job card photo')).toBeInTheDocument();

    // Add an extra custom step on top of the pre-filled template
    fireEvent.click(screen.getByRole('button', { name: /Add Step/i }));
    const step2Input = screen.getByPlaceholderText(/Step 2 instruction/i);
    fireEvent.change(step2Input, { target: { value: 'Verify spare tyre' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => expect(submittedBodies).toHaveLength(2));
    expect(submittedBodies[1].category).toBe('OTHER_WORKS');
    expect(submittedBodies[1].workType).toBe('Workshop Service');
    expect(submittedBodies[1].otpRequired).toBe(false);
    expect(submittedBodies[1].yardRuleRequired).toBe(true);
    expect(submittedBodies[1].customChecklistConfig).toEqual([
      expect.objectContaining({ label: 'Collect job card photo', required: false }),
      expect.objectContaining({ label: 'Verify spare tyre', type: 'checkbox', required: true }),
    ]);
  });

  it('displays Credit Hold status cleanly when backend returns HELD_FOR_CREDIT_APPROVAL', async () => {
    setupFetchMock({
      onCreateOrder: (body) => ({
        success: true,
        statusCode: 201,
        message: 'Held for credit approval',
        data: {
          tripRequest: {
            id: 'ord-hold-1',
            code: 'ORD-5009',
            status: 'HELD_FOR_CREDIT_APPROVAL',
            source: 'B2B_PORTAL',
            companyId: 'cmp-1',
            tripType: 'POINT_TO_POINT',
            pickupAddress: body.pickupAddress,
            pickupLatitude: body.pickupLatitude,
            pickupLongitude: body.pickupLongitude,
            dropAddress: body.dropAddress,
            dropLatitude: body.dropLatitude,
            dropLongitude: body.dropLongitude,
            vehicleId: body.vehicleId,
            vehicleType: 'suv',
            notes: body.note,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      }),
    });

    renderBookDriverPage('/book-driver?category=VEHICLE_CHANGE');

    expect(
      await screen.findByRole('radio', { name: /Vehicle Change/i })
    ).toHaveAttribute('aria-checked', 'true');

    await fillCommonRouteAndSchedule();
    const secondarySelect = document.getElementById(
      'secondary-vehicle-selection-input'
    ) as HTMLSelectElement;
    // Primary vehicle must be excluded from secondary swap dropdown
    expect(
      Array.from(secondarySelect.options).some((opt) => opt.value === TWO_VEHICLES[0].id)
    ).toBe(false);
    fireEvent.change(secondarySelect, { target: { value: TWO_VEHICLES[1].id } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    expect(await screen.findByText('Credit Hold: Pending Admin Approval')).toBeInTheDocument();
  });

  it('auto-selects single assigned region and sends pickupRegionId in POST payload', async () => {
    useAuthStore.setState((prev) => ({
      ...prev,
      company: {
        ...prev.company!,
        regions: [{ id: 'reg-kochi', name: 'Kochi', code: 'COK' }],
      },
    }));

    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    expect(await screen.findByText(/Kochi \(COK\)/i)).toBeInTheDocument();
    await fillCommonRouteAndSchedule();
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => {
      expect(submittedBodies).toHaveLength(1);
    });
    expect(submittedBodies[0].pickupRegionId).toBe('reg-kochi');
  });

  it('requires operating region for multi-region companies, deduplicates matching code, auto-preselects from pickupAddress, and combines +91 country code with local digits', async () => {
    useAuthStore.setState((prev) => ({
      ...prev,
      company: {
        ...prev.company!,
        regions: [
          { id: 'reg-ang', name: 'Angamaly', code: 'ANGAMALY' },
          { id: 'reg-tvm', name: 'Thiruvananthapuram', code: 'TRV' },
        ],
      },
    }));

    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    const regionSelect = (await screen.findByLabelText(/OPERATING REGION/i)) as HTMLSelectElement;
    expect(regionSelect.value).toBe('');
    expect(screen.getByRole('option', { name: 'Angamaly' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Angamaly (ANGAMALY)' })).not.toBeInTheDocument();

    // Submitting without region shows validation error
    await fillCommonRouteAndSchedule();
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(
      await screen.findByText(/Please select the operating region for this trip/i)
    ).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    // Selecting a region and submitting succeeds with real coordinates
    fireEvent.change(regionSelect, { target: { value: 'reg-tvm' } });
    expect(regionSelect.value).toBe('reg-tvm');

    // Country code dropdown defaults to India (IN / +91) and combines with local digits
    const countryCodeSelect = screen.getByLabelText(/Country code/i) as HTMLSelectElement;
    expect(countryCodeSelect.value).toBe('IN');
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '9845011223' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    await waitFor(() => {
      expect(submittedBodies).toHaveLength(1);
    });
    expect(submittedBodies[0].pickupRegionId).toBe('reg-tvm');
    expect(submittedBodies[0].contactPhone).toBe('+919845011223');
  });

  it('requires receiver contact name and phone and supports all libphonenumber-js country codes', async () => {
    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    fireEvent.click(await screen.findByLabelText(/PARTNER YARD PICKUP/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirm pickup location/i }));
    fireEvent.click(screen.getByLabelText(/DELIVERY DESTINATION/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirm destination location/i }));
    fireEvent.change(screen.getByLabelText(/REPORTING DATE/i), {
      target: { value: getFutureDateStr() },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING TIME/i), {
      target: { value: '14:30' },
    });
    const primarySelect = document.getElementById('vehicle-selection-input') as HTMLSelectElement;
    fireEvent.change(primarySelect, {
      target: { value: TWO_VEHICLES[0].id },
    });

    // Submitting without receiver contact blocks submission with field errors
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(await screen.findByText(/Receiver contact person name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Receiver contact phone number is required/i)).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    // Selecting UAE (+971) from full country list and entering valid UAE mobile number
    const countryCodeSelect = screen.getByLabelText(/Country code/i) as HTMLSelectElement;
    expect(countryCodeSelect.options.length).toBeGreaterThan(200);
    fireEvent.change(countryCodeSelect, { target: { value: 'AE' } });
    fireEvent.change(screen.getByLabelText(/CONTACT PERSON NAME/i), {
      target: { value: 'Tariq Al Mansoor' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '501234567' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT EMAIL/i), {
      target: { value: 'receiver@company.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    await waitFor(() => {
      expect(submittedBodies).toHaveLength(1);
    });
    expect(submittedBodies[0].contactName).toBe('Tariq Al Mansoor');
    expect(submittedBodies[0].contactPhone).toBe('+971501234567');
  });

  it('enforces Indian phone rules and requires a valid contact email', async () => {
    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    fireEvent.click(await screen.findByLabelText(/PARTNER YARD PICKUP/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirm pickup location/i }));
    fireEvent.click(screen.getByLabelText(/DELIVERY DESTINATION/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirm destination location/i }));
    fireEvent.change(screen.getByLabelText(/REPORTING DATE/i), {
      target: { value: getFutureDateStr() },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING TIME/i), {
      target: { value: '14:30' },
    });
    const primarySelect = document.getElementById('vehicle-selection-input') as HTMLSelectElement;
    fireEvent.change(primarySelect, {
      target: { value: TWO_VEHICLES[0].id },
    });

    fireEvent.change(screen.getByLabelText(/CONTACT PERSON NAME/i), {
      target: { value: 'Arjun Menon' },
    });
    // Invalid Indian number starting with 5
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '5123456789' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(
      await screen.findByText(/Indian phone numbers \(\+91\) must be 10 digits starting with 6, 7, 8, or 9/i)
    ).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    // Fix primary phone, add alternate phone & email
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '9845011223' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add alternate phone/i }));
    fireEvent.change(screen.getByPlaceholderText(/Alternate #1/i), {
      target: { value: '9876543210' },
    });
    const email = screen.getByLabelText(/CONTACT EMAIL/i);
    expect(email).toBeRequired();
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(screen.getByText(/Receiver contact email is required/i)).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    fireEvent.change(email, { target: { value: 'invalid-email' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    fireEvent.change(email, { target: { value: 'arjun@company.com' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    await waitFor(() => {
      expect(submittedBodies).toHaveLength(1);
    });
    expect(submittedBodies[0].contactPhone).toBe('+919845011223');
    expect(submittedBodies[0].additionalPhones).toEqual(['+919876543210']);
    expect(submittedBodies[0].contactEmail).toBe('arjun@company.com');
  });

  it('blocks submission when pickup or drop address lacks valid coordinates', async () => {
    const { submittedBodies } = setupFetchMock();
    renderBookDriverPage();

    // Force address text without picking coordinates via LocationPickerModal
    fireEvent.change(await screen.findByLabelText(/PARTNER YARD PICKUP/i), {
      target: { value: 'Typed Pickup Without Coords' },
    });
    fireEvent.change(screen.getByLabelText(/DELIVERY DESTINATION/i), {
      target: { value: 'Typed Drop Without Coords' },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING DATE/i), {
      target: { value: getFutureDateStr() },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING TIME/i), {
      target: { value: '14:30' },
    });
    const primarySelect = document.getElementById('vehicle-selection-input') as HTMLSelectElement;
    fireEvent.change(primarySelect, {
      target: { value: TWO_VEHICLES[0].id },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT PERSON NAME/i), {
      target: { value: 'Arjun Menon' },
    });
    fireEvent.change(screen.getByLabelText(/CONTACT PHONE NUMBER/i), {
      target: { value: '9845011223' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(
      await screen.findByText(/Please select a valid pickup location from the map or search/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please select a valid drop location from the map or search/i)
    ).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);
  });
});
