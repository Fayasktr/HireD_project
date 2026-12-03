import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase, setInMemoryAdminProfile } from '@/Test/Handlers'
import { profileApi } from '../Api/ProfileApi'

function renderApp(initialPath = '/profile') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Super Admin Profile & Configuration Suite', () => {
  beforeEach(() => {
    resetTestDatabase()
    profileApi.resetLocalState()
    useAuthStore.getState().clearSession()
  })

  it('1. normal admin is redirected away from /profile and does not see Profile tab in sidebar', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'normal_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_normal',
        email: 'ops@hired.com',
        name: 'Regular Ops Admin',
        isSuperAdmin: false,
      },
    })

    const { router } = renderApp('/profile')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(router.state.location.pathname).toBe('/dashboard')
    expect(screen.queryByText('Profile')).not.toBeInTheDocument()
    expect(screen.queryByText('CONFIGURATION')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retail Packages' })).not.toBeInTheDocument()
  })

  it('opens the B2C package manager from the Super Admin configuration menu', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Root Super Admin',
        isSuperAdmin: true,
      },
    })

    const { router } = renderApp('/dashboard')
    const user = userEvent.setup()
    const shortcut = await screen.findByRole('button', { name: 'Retail Packages' })
    await user.click(shortcut)

    const dialog = screen.getByRole('dialog', { name: /Retail Trip Packages/i })
    expect(within(dialog).getByRole('button', { name: 'Add Package' })).toBeInTheDocument()
    expect(await within(dialog).findByText('Airport Transfer Package')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Close dialog' }))
    expect(dialog).not.toBeInTheDocument()
    expect(shortcut).toHaveFocus()
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('2. super admin sees Profile tab in sidebar below Admin Management and can access /profile', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Root Super Admin',
        isSuperAdmin: true,
      },
    })

    renderApp('/dashboard')

    await waitFor(() => {
      expect(screen.getByText('CONFIGURATION')).toBeInTheDocument()
    })

    // Both User/Admin Management and Profile tab should be visible under CONFIGURATION
    expect(screen.getByText(/Staff & Roles|Admin Management/)).toBeInTheDocument()
    expect(screen.getByText('Profile')).toBeInTheDocument()

    // Click Profile tab to navigate
    const user = userEvent.setup()
    await user.click(screen.getByText('Profile'))

    await waitFor(() => {
      expect(screen.getByText('HireD Point of Contact Configuration')).toBeInTheDocument()
    })
    expect(screen.queryByText(/Available Operating (Locations|Zones)/i)).not.toBeInTheDocument()
  })

  it('3. renders Super Admin profile identity card with name, email, and badges', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Super Admin User',
        isSuperAdmin: true,
      },
    })

    renderApp('/profile')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Super Admin User' })).toBeInTheDocument()
      expect(screen.getAllByText('Super Admin').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('superadmin@hired.com')).toBeInTheDocument()
    })
  })

  it('4. updates HireD Point of Contact email, phone, and WhatsApp numbers', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Super Admin',
        isSuperAdmin: true,
      },
    })

    renderApp('/profile')

    const user = userEvent.setup()

    // Wait until POC data is loaded and verify initially displayed as key-value overview with Edit Configuration button
    await waitFor(() => {
      const pocCard = screen.getByTestId('point-of-contact-card')
      expect(within(pocCard).getByText('support@hired.com')).toBeInTheDocument()
      expect(within(pocCard).getByRole('button', { name: /Edit Configuration/i })).toBeInTheDocument()
      expect(within(pocCard).queryByRole('button', { name: /Reset/i })).not.toBeInTheDocument()
      expect(within(pocCard).queryByText(/Last updated/i)).not.toBeInTheDocument()
    })

    // Click "Edit Configuration" on the top right to switch to editable form
    const pocCard = screen.getByTestId('point-of-contact-card')
    await user.click(within(pocCard).getByRole('button', { name: /Edit Configuration/i }))

    const emailInput = screen.getByLabelText(/Support Email/i)
    const phoneInput = screen.getByLabelText(/Primary Phone/i)
    const whatsappInput = screen.getByLabelText(/WhatsApp Number/i)

    expect(emailInput).not.toBeDisabled()

    await user.clear(emailInput)
    await user.type(emailInput, 'operations.support@hired.com')

    await user.clear(phoneInput)
    await user.type(phoneInput, '+919988776655')

    await user.clear(whatsappInput)
    await user.type(whatsappInput, '+919876501234')

    const saveButton = screen.getByRole('button', { name: /Save Configuration/i })
    await user.click(saveButton)

    await waitFor(() => {
      const updatedCard = screen.getByTestId('point-of-contact-card')
      expect(within(updatedCard).getByText('operations.support@hired.com')).toBeInTheDocument()
      expect(within(updatedCard).getByText('+919988776655')).toBeInTheDocument()
      expect(within(updatedCard).getByText('+919876501234')).toBeInTheDocument()
      // View returns to key-value overview mode with Edit Configuration button
      expect(within(updatedCard).getByRole('button', { name: /Edit Configuration/i })).toBeInTheDocument()
    })
  })

  it('9. validates invalid email or phone in Point of Contact form', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Super Admin',
        isSuperAdmin: true,
      },
    })

    renderApp('/profile')

    const user = userEvent.setup()

    // Wait until POC data is loaded
    await waitFor(() => {
      const pocCard = screen.getByTestId('point-of-contact-card')
      expect(within(pocCard).getByText('support@hired.com')).toBeInTheDocument()
      expect(within(pocCard).getByRole('button', { name: /Edit Configuration/i })).toBeInTheDocument()
    })

    // Enable editing
    const pocCard = screen.getByTestId('point-of-contact-card')
    await user.click(within(pocCard).getByRole('button', { name: /Edit Configuration/i }))

    const emailInput = screen.getByLabelText(/Support Email/i)
    await user.clear(emailInput)
    await user.type(emailInput, 'invalid-email-address')

    const saveButton = screen.getByRole('button', { name: /Save Configuration/i })
    await user.click(saveButton)

    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument()
    })
  })

  it('10. integrates GET /api/v1/admin/profile and displays official contact channels and zones', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Alex Smith',
        isSuperAdmin: true,
      },
    })

    const profile = await profileApi.getProfile()
    expect(profile.name).toBe('Alex Smith')
    expect(profile.email).toBe('superadmin@hired.com')
    expect(profile.contact?.supportEmail).toBe('support@hired.com')
    expect(profile.zones.length).toBeGreaterThan(0)
  })

  it('11. creates zone via POST /api/v1/admin/profile/zones and toggles status via PATCH /api/v1/admin/profile/zones/:zoneId/status', async () => {
    const created = await profileApi.addZone({
      name: 'Kottayam Logistics Hub',
      phone: '+919847098765',
      status: 'ACTIVE',
      address: 'MC Road Cargo Yard, Kottayam',
    })

    expect(created.id).toBeDefined()
    expect(created.name).toBe('Kottayam Logistics Hub')
    expect(created.status).toBe('ACTIVE')

    const updatedProfile = await profileApi.updateZoneStatus(created.id, 'INACTIVE')
    const updatedZone = updatedProfile.zones.find((z) => z.id === created.id)
    expect(updatedZone?.status).toBe('INACTIVE')
  })

  it('12. updates contact info via PATCH /api/v1/admin/profile/contact', async () => {
    const updatedProfile = await profileApi.updateContact({
      supportEmail: 'ops-escalations@hired.com',
      supportPhone: '+919847099990',
      secondaryPhone: '+919847099993',
      whatsappOperationsNumber: '+919847099991',
      emergencyNumber: '+919847099992',
    })

    expect(updatedProfile.contact?.supportEmail).toBe('ops-escalations@hired.com')
    expect(updatedProfile.contact?.supportPhone).toBe('+919847099990')
    expect(updatedProfile.contact?.secondaryPhone).toBe('+919847099993')
    expect(updatedProfile.contact?.whatsappOperationsNumber).toBe('+919847099991')
    expect(updatedProfile.contact?.emergencyNumber).toBe('+919847099992')
  })

  it('13. displays empty states with actionable messages when API returns empty profile with no zones and no contact channels', async () => {
    setInMemoryAdminProfile({
      name: 'Clean Admin',
      email: 'clean@hired.com',
      contact: null,
      zones: [],
    })

    useAuthStore.getState().setSession({
      accessToken: 'super_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_clean',
        email: 'clean@hired.com',
        name: 'Clean Admin',
        isSuperAdmin: true,
      },
    })

    renderApp('/profile')

    // Header should display clean profile identity with removed header stats cards
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Clean Admin' })).toBeInTheDocument()
      expect(screen.queryByText('Service Locations')).not.toBeInTheDocument()
      expect(screen.queryByText('Support Phone')).not.toBeInTheDocument()
      expect(screen.queryByText(/Available Operating Zones/i)).not.toBeInTheDocument()
      const pocCard = screen.getByTestId('point-of-contact-card')
      expect(within(pocCard).getByText('No Contact Channels Configured')).toBeInTheDocument()
    })

    // Point of Contact empty state
    const pocCard = screen.getByTestId('point-of-contact-card')
    expect(
      within(pocCard).getByText(/No official communication channels have been configured yet/i)
    ).toBeInTheDocument()
    expect(
      within(pocCard).getByRole('button', { name: /Configure Point of Contact/i })
    ).toBeInTheDocument()

    // Clicking "Configure Point of Contact" should switch to editable form
    const user = userEvent.setup()
    await user.click(within(pocCard).getByRole('button', { name: /Configure Point of Contact/i }))

    expect(within(pocCard).getByLabelText(/Support Email/i)).toBeInTheDocument()
    expect(within(pocCard).getByRole('button', { name: /Save Configuration/i })).toBeInTheDocument()
  })
})
