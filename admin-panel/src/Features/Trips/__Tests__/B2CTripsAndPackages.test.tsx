import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { B2CPackagesModal } from '../Components/B2CPackagesModal'
import { CreateB2CTripModal } from '../Components/CreateB2CTripModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { B2CInvoiceModal } from '../Components/B2CInvoiceModal'
import { b2cApi } from '../Api/B2CApi'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'
import type { Trip, B2CInvoiceResponse } from '../Types'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

describe('Workstream 5: B2C Trips, Packages, OTP Link & Invoicing Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    resetTestDatabase()
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm-001',
        email: 'admin@hired.com',
        name: 'Super Admin User',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
    })
  })

  describe('1. B2C Pricing Packages Management (FR-805, FR-806, FR-103)', () => {
    it('renders existing B2C rate packages with base price, included km, and extra rate', async () => {
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <B2CPackagesModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(
        await screen.findByRole('heading', { name: /Retail Trip Packages/i })
      ).toBeInTheDocument()

      expect(await screen.findByText('City 4Hr / 40Km Package')).toBeInTheDocument()
      expect(screen.getByText(/₹800/i)).toBeInTheDocument()
      expect(screen.getByText(/40 km included/i)).toBeInTheDocument()
      expect(screen.getByText(/Extra: ₹20\/km/i)).toBeInTheDocument()
    })

    it('allows Admin to create a new B2C package with distance and waiting inclusions (FR-103)', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <B2CPackagesModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      const addBtn = await screen.findByRole('button', { name: /Add Package/i })
      await user.click(addBtn)

      expect(screen.getByText(/Create New Retail Package/i)).toBeInTheDocument()

      await user.type(screen.getByLabelText(/Package Name \*/i), 'Weekend Getaway 100km')
      await user.type(screen.getByLabelText(/Description/i), 'Outstation leisure package')
      await user.type(screen.getByLabelText(/Base Fixed Price \(₹\) \*/i), '2500')
      await user.type(screen.getByLabelText(/Included Distance \(km\) \*/i), '100')
      await user.type(screen.getByLabelText(/Extra KM Rate \(₹\/km\) \*/i), '25')

      const submitBtn = screen.getByRole('button', { name: /Create Package/i })
      await user.click(submitBtn)

      await waitFor(() => {
        expect(screen.queryByText(/Create New Retail Package/i)).not.toBeInTheDocument()
      })

      expect(await screen.findByText('Weekend Getaway 100km')).toBeInTheDocument()
    })

    it('restricts package management for non-admin roles and shows notice (FR-103)', async () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_ops_token',
        expiresIn: 900,
        admin: {
          id: 'ops-001',
          email: 'ops@hired.com',
          name: 'Operations Exec',
          role: 'OPERATIONS_EXECUTIVE',
          isSuperAdmin: false,
        },
      })

      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <B2CPackagesModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(
        await screen.findByText(/Only Administrators can configure or modify retail packages/i)
      ).toBeInTheDocument()

      expect(screen.queryByRole('button', { name: /Add Package/i })).not.toBeInTheDocument()
    })
  })

  describe('2. Manual B2C Trip Booking Modal (FR-805, FR-806, FR-1107)', () => {
    it('switches to ROUND_TRIP and automatically locks drop address to pickup address (FR-806)', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <CreateB2CTripModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(screen.getByRole('heading', { name: /Book B2C Retail Trip/i })).toBeInTheDocument()

      const pickupInput = screen.getByLabelText(/Pickup Address \*/i)
      await user.type(pickupInput, 'Marine Drive Walkway, Kochi')

      const roundTripBtn = screen.getByRole('button', { name: /Round Trip/i })
      await user.click(roundTripBtn)

      const dropInput = screen.getByPlaceholderText(/Synced to Pickup Location for Round Trip/i)
      expect(dropInput).toBeDisabled()
      expect(dropInput).toHaveValue('Marine Drive Walkway, Kochi')
      expect(screen.getByText(/Returns to Pickup Point/i)).toBeInTheDocument()
    })

    it('submits a valid B2C retail booking with optional secondary phone and active driver', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const handleSuccess = vi.fn()
      const handleClose = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <CreateB2CTripModal isOpen={true} onClose={handleClose} onSuccess={handleSuccess} />
        </QueryClientProvider>
      )

      await user.type(screen.getByLabelText(/Customer Full Name \*/i), 'Meera Nambiar')
      await user.type(screen.getByLabelText(/Customer Phone Number/i), '9847112233')
      await user.type(screen.getByLabelText(/Customer Email/i), 'meera@example.com')
      await user.type(screen.getByLabelText(/Alternate Contact Phone/i), '9847998877')

      await user.type(screen.getByLabelText(/Pickup Address \*/i), 'Kakkanad Infopark Phase 1, Kochi')
      await user.type(screen.getByLabelText(/Destination Drop Address \*/i), 'Ernakulam South Railway Station')

      // Select driver
      const driverSelect = screen.getByRole('combobox', { name: /Assigned Driver \*/i })
      await waitFor(() => {
        expect(within(driverSelect).getByText(/Sunil Kulkarni/i)).toBeInTheDocument()
      })
      await user.selectOptions(driverSelect, 'drv-101')

      // Schedule time
      const timeInput = screen.getByLabelText(/Scheduled Date & Time \*/i)
      await user.type(timeInput, '2026-11-25T10:30')

      const submitBtn = screen.getByRole('button', { name: /Book B2C Trip/i })
      await user.click(submitBtn)

      await waitFor(() => {
        expect(handleSuccess).toHaveBeenCalledTimes(1)
        expect(handleClose).toHaveBeenCalledTimes(1)
      })
    })

    it('opens date-time picker on click, shows +91 dial code, and sends map-picked coordinates', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const createSpy = vi.spyOn(b2cApi, 'createB2CTrip')
      const handleSuccess = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <CreateB2CTripModal isOpen={true} onClose={() => {}} onSuccess={handleSuccess} />
        </QueryClientProvider>
      )

      // 1. Country code trigger displays full "+91" inside compact auto-sized container
      const countryCodeSpan = screen.getAllByText('🇮🇳 +91').find((el) => el.tagName === 'SPAN')
      expect(countryCodeSpan).toBeDefined()
      expect(countryCodeSpan?.closest('.w-auto.shrink-0')).not.toBeNull()
      expect(countryCodeSpan?.closest('.w-28')).toBeNull()
      expect(countryCodeSpan?.closest('.w-20')).toBeNull()

      // 2. Clicking Scheduled Date & Time triggers native showPicker()
      const timeInput = screen.getByLabelText(/Scheduled Date & Time \*/i) as HTMLInputElement
      const showPickerMock = vi.fn()
      timeInput.showPicker = showPickerMock
      await user.click(timeInput)
      expect(showPickerMock).toHaveBeenCalledTimes(1)

      // 3. Pick Pickup & Drop addresses from LocationPickerModal
      await user.click(screen.getByLabelText(/Pickup Address \*/i))
      expect(await screen.findByRole('heading', { name: /Select Pickup Location/i })).toBeInTheDocument()
      await user.type(
        screen.getByPlaceholderText(/Search street, landmark, area, or city/i),
        'Lulu'
      )
      await user.click(await screen.findByText('Lulu International Shopping Mall'))
      await user.click(screen.getByRole('button', { name: /Confirm Location/i }))

      await waitFor(() => {
        expect(screen.queryByRole('heading', { name: /Select Pickup Location/i })).not.toBeInTheDocument()
      })

      await user.click(screen.getByLabelText(/Destination Drop Address \*/i))
      expect(await screen.findByRole('heading', { name: /Select Destination/i })).toBeInTheDocument()
      await user.type(
        screen.getByPlaceholderText(/Search street, landmark, area, or city/i),
        'Airport'
      )
      await user.click(await screen.findByText('Cochin International Airport (COK)'))
      await user.click(screen.getByRole('button', { name: /Confirm Location/i }))

      await waitFor(() => {
        expect(screen.queryByRole('heading', { name: /Select Destination/i })).not.toBeInTheDocument()
      })

      await user.type(screen.getByLabelText(/Customer Full Name \*/i), 'Meera Nambiar')
      await user.type(screen.getByLabelText(/Customer Phone Number/i), '9847112233')

      const driverSelect = screen.getByRole('combobox', { name: /Assigned Driver \*/i })
      await waitFor(() => {
        expect(within(driverSelect).getByText(/Sunil Kulkarni/i)).toBeInTheDocument()
      })
      await user.selectOptions(driverSelect, 'drv-101')
      await user.type(timeInput, '2026-12-03T10:30')

      await user.click(screen.getByRole('button', { name: /Book B2C Trip/i }))

      await waitFor(() => {
        expect(handleSuccess).toHaveBeenCalledTimes(1)
      })
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          pickupAddress: 'Lulu International Shopping Mall, Edappally, Kochi, Kerala 682024',
          pickupLatitude: 10.0278,
          pickupLongitude: 76.3081,
          dropAddress: 'Cochin International Airport Cargo Terminal, Nedumbassery, Ernakulam, Kerala 683111',
          dropLatitude: 10.1518,
          dropLongitude: 76.4019,
        })
      )
    }, 15000)

    it('validates B2C customer phone according to the selected country code', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const createSpy = vi.spyOn(b2cApi, 'createB2CTrip')
      const handleSuccess = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <CreateB2CTripModal isOpen={true} onClose={() => {}} onSuccess={handleSuccess} />
        </QueryClientProvider>
      )

      // Select UAE (+971) via the PhoneInput container's country dropdown trigger
      const phoneGroup = screen.getByTestId('phone-input-group')
      await user.click(within(phoneGroup).getByTestId('dropdown-trigger'))
      await user.click(within(phoneGroup).getByRole('option', { name: /United Arab Emirates/i }))

      await user.type(screen.getByLabelText(/Customer Full Name \*/i), 'Faisal Al Mansoor')
      const phoneInput = screen.getByLabelText(/Customer Phone Number/i)
      await user.type(phoneInput, '12345')
      await user.type(screen.getByLabelText(/Pickup Address \*/i), 'Marina Mall, Dubai')
      await user.type(screen.getByLabelText(/Destination Drop Address \*/i), 'Dubai Airport T3')

      const driverSelect = screen.getByRole('combobox', { name: /Assigned Driver \*/i })
      await waitFor(() => {
        expect(within(driverSelect).getByText(/Sunil Kulkarni/i)).toBeInTheDocument()
      })
      await user.selectOptions(driverSelect, 'drv-101')
      await user.type(screen.getByLabelText(/Scheduled Date & Time \*/i), '2026-12-03T14:00')

      await user.click(screen.getByRole('button', { name: /Book B2C Trip/i }))
      expect(await screen.findByText(/Enter a valid 8-9 digit UAE \(\+971\) phone number\./i)).toBeInTheDocument()
      expect(createSpy).not.toHaveBeenCalled()

      // Fix to valid 9-digit UAE mobile number
      await user.clear(phoneInput)
      await user.type(phoneInput, '501234567')
      await user.click(screen.getByRole('button', { name: /Book B2C Trip/i }))

      await waitFor(() => {
        expect(handleSuccess).toHaveBeenCalledTimes(1)
      })
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          customerPhone: '+971501234567',
        })
      )
    }, 15000)
  })

  describe('3. B2C Trip Drawer, OTP Link & Invoicing (FR-807, FR-833, FR-1201)', () => {
    const mockB2CTrip: Trip = {
      id: 'trip-b2c-999',
      tripCode: 'B2C-999001',
      clientName: 'Deepa Roy (Retail)',
      contactPersonName: 'Deepa Roy',
      contactPersonPhone: '+919847556677',
      pickupAddress: 'Vyttila Mobility Hub, Kochi',
      pickupLatitude: 9.967,
      pickupLongitude: 76.318,
      dropAddress: 'Aluva Metro Station',
      dropLatitude: 10.108,
      dropLongitude: 76.355,
      scheduledDatetime: '2026-11-24T14:00:00.000Z',
      vehicleType: 'Car',
      tripAmount: 800,
      driverSplitPercent: 70,
      driverShareAmount: 560,
      companyShareAmount: 240,
      status: 'COMPLETED',
      otpCode: '4829',
      driverId: 'drv-1',
      driverName: 'Suresh Babu',
      driverPhone: '+919876543210',
      driverType: 'SALARIED',
      entityType: 'B2C',
      b2cType: 'ONE_WAY',
      b2cDetail: {
        customerName: 'Deepa Roy',
        customerPhone: '+919847556677',
        customerEmail: 'deepa@example.com',
        extraContactPhone: null,
        trackingToken: 'token-xyz-123',
        customerRating: 5,
        customerFeedback: 'Polite driver, smooth ride, on-time arrival!',
        invoicedAt: null,
      },
      createdAt: '2026-11-24T12:00:00.000Z',
      updatedAt: '2026-11-24T15:00:00.000Z',
    }

    it('displays B2C card in drawer with customer stars and feedback (FR-833, FR-834)', async () => {
      const queryClient = createTestQueryClient()
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer
              trip={mockB2CTrip}
              isOpen={true}
              onClose={() => {}}
              onAssignDriver={() => {}}
            />
          </QueryClientProvider>
        </MemoryRouter>
      )

      expect(screen.getByText('B2C Retail Trip')).toBeInTheDocument()
      expect(screen.getByText(/5.0 \/ 5.0/i)).toBeInTheDocument()
      expect(screen.getByText(/"Polite driver, smooth ride, on-time arrival!"/i)).toBeInTheDocument()
      expect(screen.getByText('deepa@example.com')).toBeInTheDocument()
    })

    it('allows Admin to view customer dynamic tracking link and 4-digit OTP (FR-807)', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer
              trip={mockB2CTrip}
              isOpen={true}
              onClose={() => {}}
              onAssignDriver={() => {}}
            />
          </QueryClientProvider>
        </MemoryRouter>
      )

      const otpBtn = screen.getByRole('button', { name: /Customer OTP & Tracking/i })
      await user.click(otpBtn)

      expect(await screen.findByText(/Dropoff Closure OTP/i)).toBeInTheDocument()
      expect(screen.getByText(/Per PRD FR-807, there is no public customer portal/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Copy/i })).toBeInTheDocument()
    })

    it('generates an individual B2C tax invoice and displays line items with GST (FR-1201)', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer
              trip={mockB2CTrip}
              isOpen={true}
              onClose={() => {}}
              onAssignDriver={() => {}}
            />
          </QueryClientProvider>
        </MemoryRouter>
      )

      const generateInvoiceBtn = screen.getByRole('button', { name: /Generate B2C Invoice/i })
      await user.click(generateInvoiceBtn)

      expect(await screen.findByRole('heading', { name: /B2C Retail Tax Invoice/i })).toBeInTheDocument()
      expect(screen.getByText(/Covers up to 40 km base distance/i)).toBeInTheDocument()
      expect(screen.getByText(/GST Tax \(18%\):/i)).toBeInTheDocument()
      expect(screen.getByText(/Net Amount Payable:/i)).toBeInTheDocument()
    })

    it('renders B2C invoice modal with printed breakdown details', () => {
      const mockInvoice: B2CInvoiceResponse = {
        invoiceNumber: 'INV-B2C-TRP-999',
        tripId: 'trip-b2c-999',
        tripCode: 'B2C-999001',
        customerName: 'Deepa Roy',
        customerPhone: '+919847556677',
        packageName: 'City 4Hr / 40Km Package',
        basePrice: 800,
        includedKm: 40,
        actualKm: 52,
        extraKm: 12,
        extraKmRate: 20,
        extraKmAmount: 240,
        totalAmount: 1040,
        taxAmount: 187.2,
        netPayable: 1227.2,
        invoicedAt: '2026-11-24T16:00:00.000Z',
      }

      render(<B2CInvoiceModal isOpen={true} onClose={() => {}} invoice={mockInvoice} />)

      expect(screen.getByText('INV-B2C-TRP-999')).toBeInTheDocument()
      expect(screen.getByText('City 4Hr / 40Km Package')).toBeInTheDocument()
      expect(screen.getByText(/12 km/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Print Invoice/i })).toBeInTheDocument()
    })
  })
})
