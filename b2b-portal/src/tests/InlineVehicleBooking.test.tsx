import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookDriverPage } from '@/pages/BookDriverPage';
import { useAuthStore } from '@/store/useAuthStore';
import { tokenStorage } from '@/services/tokenStorage';
import { useToastStore } from '@/store/useToastStore';
import {
  formatVehicleRegistration,
  validateVehicleRegistration,
} from '@/types/vehicle';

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

const SAVED_FLEET = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    makeAndModel: 'Toyota Innova Crysta',
    registrationNumber: 'KL-01-AA-1111',
    transmission: 'automatic',
    fuelType: 'diesel',
    vehicleType: 'car',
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

describe('Permanent Indian Vehicle Registration Formatting & Validation', () => {
  it('auto-inserts hyphens across state, DL, BH, VA, and diplomatic formats', () => {
    // 1-letter series: KL-32-F-4565
    let val = '';
    for (const ch of 'kl32f4565') {
      val = formatVehicleRegistration(val + ch, val);
    }
    expect(val).toBe('KL-32-F-4565');

    // 2-letter series: KL-32-GH-3435
    val = '';
    for (const ch of 'kl32gh3435') {
      val = formatVehicleRegistration(val + ch, val);
    }
    expect(val).toBe('KL-32-GH-3435');

    // 3-letter series (Delhi): DL-01-CAB-1234
    expect(formatVehicleRegistration('dl01cab1234')).toBe('DL-01-CAB-1234');

    // Bharat Series: 22-BH-1234-AA
    expect(formatVehicleRegistration('22bh1234aa')).toBe('22-BH-1234-AA');

    // Vintage Series: DL-VA-AA-0001
    expect(formatVehicleRegistration('dlvaaa0001')).toBe('DL-VA-AA-0001');

    // Diplomatic Series: 77-CD-1, 199-CC-123, 99-UN-45
    expect(formatVehicleRegistration('77cd1')).toBe('77-CD-1');
    expect(formatVehicleRegistration('199cc123')).toBe('199-CC-123');
    expect(formatVehicleRegistration('99un45')).toBe('99-UN-45');
  });

  it('accepts all valid permanent formats and rejects temporary/invalid plates', () => {
    for (const valid of [
      'KL-32-F-4565',
      'KL-32-GH-3435',
      'DL-01-CAB-1234',
      'DL-1C-AA-1234',
      'KL-7-F-4565',
      'KL-07-1234',
      'TG-09-AB-1234',
      '22-BH-1234-AA',
      'DL-VA-AA-0001',
      '77-CD-1',
    ]) {
      expect(validateVehicleRegistration(valid)).toBeNull();
    }

    for (const invalid of [
      'T-0326-KL-01-1234',
      'KL-01-TEMP-1234',
      'KL-01-TMP-1234',
      'KL-00-AB-1234',
      'KL-32-AB-0000',
      '20-BH-1234-AA',
      'XX-01-AB-1234',
    ]) {
      expect(validateVehicleRegistration(invalid)).not.toBeNull();
    }
  });
});

describe('BookDriverPage — Inline Vehicle Booking & Saved/New Modes', () => {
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

  function setupFetch(vehicles: unknown[]) {
    const submittedBodies: Array<Record<string, unknown>> = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/api/v1/company/vehicles')) {
        return jsonResponse({ success: true, data: { vehicles } });
      }
      if (url.includes('/api/v1/company/trip-requests/drafts')) {
        return jsonResponse({
          success: true,
          data: { drafts: [], pagination: { total: 0, page: 1, limit: 5, totalPages: 1 } },
        });
      }
      if (url.includes('/api/v1/company/dashboard/counts') || url.includes('/api/v1/company/badge-counts')) {
        return jsonResponse({
          success: true,
          data: { pendingRequestsCount: 0, activeTripsCount: 0, fleetCount: vehicles.length },
        });
      }
      if (url.endsWith('/api/v1/company/trip-requests') && method === 'POST') {
        const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        submittedBodies.push(parsedBody);
        return jsonResponse(
          {
            success: true,
            statusCode: 201,
            data: {
              tripRequest: {
                id: 'ord-inline-1',
                code: 'ORD-7001',
                status: 'RECEIVED',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                pickupAddress: parsedBody.pickupAddress,
                pickupLatitude: parsedBody.pickupLatitude,
                pickupLongitude: parsedBody.pickupLongitude,
                dropAddress: parsedBody.dropAddress,
                dropLatitude: parsedBody.dropLatitude,
                dropLongitude: parsedBody.dropLongitude,
                vehicleId: 'generated-veh-id',
                vehicleType: 'car',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          },
          201
        );
      }
      return jsonResponse({ success: true, data: {} });
    }) as unknown as typeof fetch;

    return { submittedBodies };
  }

  function renderPage() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/book-driver']}>
          <BookDriverPage />
        </MemoryRouter>
      </QueryClientProvider>
    );
    return { ...view, invalidateSpy };
  }

  async function fillRouteScheduleAndContact() {
    fireEvent.click(
      await screen.findByLabelText(/PARTNER YARD PICKUP|HANDOVER PICKUP LOCATION/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Confirm pickup location/i }));
    fireEvent.click(screen.getByLabelText(/DELIVERY DESTINATION|SWAP DESTINATION/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirm destination location/i }));
    fireEvent.change(screen.getByLabelText(/REPORTING DATE/i), {
      target: { value: getFutureDateStr() },
    });
    fireEvent.change(screen.getByLabelText(/REPORTING TIME/i), {
      target: { value: '15:00' },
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

  it('renders booking form directly with mandatory inline fields at 0 saved vehicles and invalidates fleet caches on submit', async () => {
    const { submittedBodies } = setupFetch([]);
    const { invalidateSpy } = renderPage();

    // Never shows old EmptyFleetState gate
    expect(await screen.findByLabelText(/^REGISTRATION NUMBER/i)).toBeInTheDocument();
    expect(screen.queryByText(/Add your first vehicle to request for a driver/i)).not.toBeInTheDocument();

    await fillRouteScheduleAndContact();

    // Attempting submit with empty inline fields enforces all 5 as mandatory
    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    expect(await screen.findByText(/Vehicle registration number is mandatory/i)).toBeInTheDocument();
    expect(screen.getByText(/Vehicle make and model is mandatory/i)).toBeInTheDocument();
    expect(screen.getByText(/Vehicle type is mandatory/i)).toBeInTheDocument();
    expect(screen.getByText(/Transmission is mandatory/i)).toBeInTheDocument();
    expect(screen.getByText(/Fuel type is mandatory/i)).toBeInTheDocument();
    expect(submittedBodies).toHaveLength(0);

    // Fill inline fields using unformatted plate input to verify auto-hyphenation
    fireEvent.change(screen.getByLabelText(/^REGISTRATION NUMBER/i), {
      target: { value: 'kl32f4565' },
    });
    expect(screen.getByLabelText(/^REGISTRATION NUMBER/i)).toHaveValue('KL-32-F-4565');
    fireEvent.change(screen.getByLabelText(/^MAKE & MODEL/i), {
      target: { value: 'Toyota Innova Crysta' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-type-select')!, {
      target: { value: 'car' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-transmission-select')!, {
      target: { value: 'automatic' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-fuel-select')!, {
      target: { value: 'diesel' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => expect(submittedBodies).toHaveLength(1));
    expect(submittedBodies[0].vehicleId).toBeUndefined();
    expect(submittedBodies[0].newVehicle).toEqual({
      registrationNumber: 'KL-32-F-4565',
      makeAndModel: 'Toyota Innova Crysta',
      vehicleType: 'car',
      transmission: 'automatic',
      fuelType: 'diesel',
    });

    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['companyVehicles'] })
    );
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['dashboardCounts'] })
    );
  });

  it('supports dual inline entry for VEHICLE_CHANGE with 0 saved vehicles', async () => {
    const { submittedBodies } = setupFetch([]);
    renderPage();

    fireEvent.click(await screen.findByRole('radio', { name: /Vehicle Change/i }));
    await fillRouteScheduleAndContact();

    fireEvent.change(screen.getByLabelText(/^REGISTRATION NUMBER/i), {
      target: { value: 'kl32gh3435' },
    });
    fireEvent.change(screen.getByLabelText(/^MAKE & MODEL/i), {
      target: { value: 'Honda City' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-type-select')!, {
      target: { value: 'car' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-transmission-select')!, {
      target: { value: 'manual' },
    });
    fireEvent.change(document.getElementById('primary-vehicle-fuel-select')!, {
      target: { value: 'petrol' },
    });

    fireEvent.change(screen.getByLabelText(/SECOND REGISTRATION NUMBER/i), {
      target: { value: '22bh1234aa' },
    });
    expect(screen.getByLabelText(/SECOND REGISTRATION NUMBER/i)).toHaveValue('22-BH-1234-AA');
    fireEvent.change(screen.getByLabelText(/SECOND MAKE & MODEL/i), {
      target: { value: 'MG ZS EV' },
    });
    fireEvent.change(document.getElementById('secondary-vehicle-type-select')!, {
      target: { value: 'car' },
    });
    fireEvent.change(document.getElementById('secondary-vehicle-transmission-select')!, {
      target: { value: 'automatic' },
    });
    fireEvent.change(document.getElementById('secondary-vehicle-fuel-select')!, {
      target: { value: 'electric' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));

    await waitFor(() => expect(submittedBodies).toHaveLength(1));
    expect(submittedBodies[0].category).toBe('VEHICLE_CHANGE');
    expect(submittedBodies[0].newVehicle).toMatchObject({ registrationNumber: 'KL-32-GH-3435' });
    expect(submittedBodies[0].newSecondaryVehicle).toMatchObject({ registrationNumber: '22-BH-1234-AA' });
  });

  it('renders Select Saved vs Enter New toggle when fleet exists and shows reuse hint on matching plate', async () => {
    const { submittedBodies } = setupFetch(SAVED_FLEET);
    renderPage();

    const modeTabs = await screen.findByRole('tablist', { name: /Primary vehicle entry mode/i });
    expect(modeTabs).toBeInTheDocument();

    // Switch to Enter New Vehicle and type an already stored registration number
    fireEvent.click(screen.getByRole('tab', { name: /Enter New Vehicle/i }));
    fireEvent.change(screen.getByLabelText(/^REGISTRATION NUMBER/i), {
      target: { value: 'KL-01-AA-1111' },
    });

    expect(
      await screen.findByText(/existing fleet record will be reused/i)
    ).toBeInTheDocument();

    // Fill saved specs button populates all required fields cleanly
    fireEvent.click(screen.getByRole('button', { name: /Fill saved details/i }));
    await fillRouteScheduleAndContact();

    fireEvent.click(screen.getByRole('button', { name: /Submit Driver Request/i }));
    await waitFor(() => expect(submittedBodies).toHaveLength(1));
    expect(submittedBodies[0].newVehicle).toEqual({
      registrationNumber: 'KL-01-AA-1111',
      makeAndModel: 'Toyota Innova Crysta',
      vehicleType: 'car',
      transmission: 'automatic',
      fuelType: 'diesel',
    });
  });
});
