import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'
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
    expect(screen.queryByText('ADMINISTRATION')).not.toBeInTheDocument()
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
      expect(screen.getByText('ADMINISTRATION')).toBeInTheDocument()
    })

    // Both Admin Management and Profile tab should be visible under ADMINISTRATION
    expect(screen.getByText('Admin Management')).toBeInTheDocument()
    expect(screen.getByText('Profile')).toBeInTheDocument()

    // Click Profile tab to navigate
    const user = userEvent.setup()
    await user.click(screen.getByText('Profile'))

    await waitFor(() => {
      expect(screen.getByText(/Available Operating (Locations|Zones)/i)).toBeInTheDocument()
      expect(screen.getByText('HireD Point of Contact Configuration')).toBeInTheDocument()
    })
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

  it('4. displays existing operating places and filters locations by search query', async () => {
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

    await waitFor(() => {
      expect(screen.getByText('Kochi (Cochin)')).toBeInTheDocument()
      expect(screen.getByText('Thiruvananthapuram (Trivandrum)')).toBeInTheDocument()
    })

    // Filter using search box
    const user = userEvent.setup()
    const searchInput = screen.getByPlaceholderText(/Search by (city|zone), region, or (hub|address)\.\.\./i)
    await user.type(searchInput, 'Calicut')

    expect(screen.getByText('Kozhikode (Calicut)')).toBeInTheDocument()
    expect(screen.queryByText('Thiruvananthapuram (Trivandrum)')).not.toBeInTheDocument()
  })

  it('5. adds a new operating location and verifies it appears in the list', async () => {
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

    await waitFor(() => {
      expect(screen.getByText('Add Operating Zone')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Add Operating Zone'))

    expect(screen.getByRole('heading', { name: 'Add Operating Zone' })).toBeInTheDocument()

    // Fill the zone form (Zone Area, optional Zonal Office Address, regional contact, status)
    await user.type(screen.getByLabelText(/Zone Area/i), 'Kannur')
    await user.type(screen.getByLabelText(/Zonal Office Address/i), 'Kannur Airport Logistics Park, Mattannur')

    await user.click(screen.getByRole('button', { name: 'Create Zone' }))

    await waitFor(() => {
      expect(screen.getByText('Kannur')).toBeInTheDocument()
      expect(screen.getByText('Kannur Airport Logistics Park, Mattannur')).toBeInTheDocument()
    })
  })

  it('6. edits an existing operating location and updates values', async () => {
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

    await waitFor(() => {
      expect(screen.getByLabelText('Edit Kochi (Cochin)')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Edit Kochi (Cochin)'))

    expect(screen.getByRole('heading', { name: 'Edit Operating Zone' })).toBeInTheDocument()

    const nameInput = screen.getByLabelText(/Zone Area/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Kochi Greater Metro Hub')

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => {
      expect(screen.getByText('Kochi Greater Metro Hub')).toBeInTheDocument()
    })
  })

  it('7. deletes an operating location with confirmation dialog', async () => {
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

    await waitFor(() => {
      expect(screen.getByLabelText('Delete Thrissur')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Delete Thrissur'))

    // Confirmation dialog opens
    expect(screen.getByRole('heading', { name: 'Delete Operating Zone' })).toBeInTheDocument()
    expect(screen.getByText(/Are you sure you want to remove/i)).toBeInTheDocument()

    // Confirm deletion
    const confirmButton = screen.getByRole('button', { name: 'Delete Zone' })
    await user.click(confirmButton)

    await waitFor(() => {
      expect(screen.queryByLabelText('Delete Thrissur')).not.toBeInTheDocument()
    })
  })

  it('8. updates HireD Point of Contact email, phone, and WhatsApp numbers', async () => {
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
})
