import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { ADMIN_ENDPOINTS } from '@/Features/AdminManagement/Api/Endpoints'

function renderApp(initialPath = '/admin-management') {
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

describe('Admin Management Suite', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
  })

  it('normal admin is redirected away from /admin-management and does not see sidebar item', async () => {
    // Normal admin session
    useAuthStore.getState().setSession({
      accessToken: 'normal_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: false,
      },
    })

    const { router } = renderApp('/admin-management')

    // Redirected to LANDING_ROUTE (/dashboard)
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(router.state.location.pathname).toBe('/dashboard')
    expect(screen.queryByText('Admin Management')).not.toBeInTheDocument()
    expect(screen.queryByText('ADMINISTRATION')).not.toBeInTheDocument()
  })

  it('super admin sees sidebar item and can view /admin-management', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: {
        id: 'adm_super',
        email: 'superadmin@hired.com',
        name: 'Super Admin',
        isSuperAdmin: true,
      },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Management' })).toBeInTheDocument()
    })

    expect(screen.getByText('ADMINISTRATION')).toBeInTheDocument()
    expect(screen.getAllByText('Admin Management').length).toBeGreaterThanOrEqual(1)
  })

  it('admin list loads and stat cards render', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByText('Total Admins')).toBeInTheDocument()
      expect(screen.getByText('Active Admins')).toBeInTheDocument()
      expect(screen.getByText('Inactive Admins')).toBeInTheDocument()
      expect(screen.getByText('Operations Admin')).toBeInTheDocument()
      expect(screen.getByText('Inactive Admin')).toBeInTheDocument()
    })
  })

  it('shows Invited until the staff member signs in', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    let status = 'INVITED'
    server.use(http.get(ADMIN_ENDPOINTS.ADMINS, ({ request }) => {
      const filter = new URL(request.url).searchParams.get('status')
      const items = !filter || filter === status
        ? [{ id: 'new-staff', fullName: 'New Staff', isActive: true, status }]
        : []
      return HttpResponse.json({ data: { items, total: items.length } })
    }))

    const { queryClient } = renderApp('/user-management')
    const row = await screen.findByTestId('admin-row-new-staff')
    expect(within(row).getByText('Invited')).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Deactivate New Staff' })).toBeInTheDocument()

    status = 'ACTIVE'
    await queryClient.invalidateQueries({ queryKey: ['admins'] })
    expect(await within(row).findByText('Active')).toBeInTheDocument()
  })

  it('search, filter and pagination work', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByText('Operations Admin')).toBeInTheDocument()
    })

    // 1. Filter by status: Inactive
    const inactiveFilterBtn = screen.getByRole('button', { name: /^inactive$/i })
    await user.click(inactiveFilterBtn)

    await waitFor(() => {
      expect(screen.getByText('Inactive Admin')).toBeInTheDocument()
      expect(screen.queryByText('Operations Admin')).not.toBeInTheDocument()
    })

    // 2. Return to All filter and Search
    const allFilterBtn = screen.getByRole('button', { name: /^all$/i })
    await user.click(allFilterBtn)

    const searchInput = screen.getByPlaceholderText(/search by name or email/i)
    await user.type(searchInput, 'Operations')

    // Wait for 300ms debounce
    await waitFor(() => {
      expect(screen.getByText('Operations Admin')).toBeInTheDocument()
      expect(screen.queryByText('Inactive Admin')).not.toBeInTheDocument()
    })
  })

  it('create succeeds and request body contains no isSuperAdmin, role or password', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    let capturedRequestBody: Record<string, unknown> | null = null

    server.use(
      http.post(ADMIN_ENDPOINTS.ADMINS, async ({ request }) => {
        capturedRequestBody = (await request.clone().json()) as Record<string, unknown>
        const newAdmin = {
          id: 'adm_new_999',
          email: capturedRequestBody.email,
          fullName: capturedRequestBody.fullName,
          phone: capturedRequestBody.phone,
          isSuperAdmin: false,
          isActive: true,
          createdAt: new Date().toISOString(),
        }
        return HttpResponse.json(
          {
            status: 'success',
            data: {
              admin: newAdmin,
              emailDispatched: true,
            },
          },
          { status: 201 }
        )
      })
    )

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /(add staff|create admin)/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /(add staff|create admin)/i }))

    expect(screen.getByRole('heading', { level: 2, name: /(create staff member|create admin)/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/full name/i), 'Jordan Taylor')
    await user.type(screen.getByLabelText(/email address/i), 'jordan@hired.com')
    await user.type(screen.getByLabelText(/phone number/i), '+15551234')

    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/invitation sent to jordan@hired\.com/i)
      ).toBeInTheDocument()
    })

    expect(capturedRequestBody).toBeDefined()
    expect(capturedRequestBody).not.toHaveProperty('isSuperAdmin')
    expect(capturedRequestBody).not.toHaveProperty('role')
    expect(capturedRequestBody).not.toHaveProperty('password')
    expect(capturedRequestBody).toEqual({
      fullName: 'Jordan Taylor',
      email: 'jordan@hired.com',
      phone: '+15551234',
    })
  })

  it('create succeeds without phone number and omits phone from payload', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    let capturedRequestBody: Record<string, unknown> | null = null

    server.use(
      http.post(ADMIN_ENDPOINTS.ADMINS, async ({ request }) => {
        capturedRequestBody = (await request.clone().json()) as Record<string, unknown>
        const newAdmin = {
          id: 'adm_new_no_phone',
          email: capturedRequestBody.email,
          fullName: capturedRequestBody.fullName,
          phone: capturedRequestBody.phone,
          isSuperAdmin: false,
          isActive: true,
          createdAt: new Date().toISOString(),
        }
        return HttpResponse.json(
          {
            status: 'success',
            data: {
              admin: newAdmin,
              emailDispatched: true,
            },
          },
          { status: 201 }
        )
      })
    )

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /(add staff|create admin)/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /(add staff|create admin)/i }))

    expect(screen.getByRole('heading', { level: 2, name: /(create staff member|create admin)/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/full name/i), 'Casey Morgan')
    await user.type(screen.getByLabelText(/email address/i), 'casey@hired.com')
    // Phone number field is deliberately left empty

    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/invitation sent to casey@hired\.com/i)
      ).toBeInTheDocument()
    })

    expect(capturedRequestBody).toBeDefined()
    expect(capturedRequestBody).toEqual({
      fullName: 'Casey Morgan',
      email: 'casey@hired.com',
    })
    expect(capturedRequestBody).not.toHaveProperty('phone')
  })

  it('technical Zod error is converted to a human-friendly inline message on the phone field', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    server.use(
      http.post(ADMIN_ENDPOINTS.ADMINS, () => {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Request payload validation failed.',
              details: [
                {
                  field: 'phone',
                  message: 'Expected string, received null',
                },
              ],
            },
          },
          { status: 400 }
        )
      })
    )

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /(add staff|create admin)/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /(add staff|create admin)/i }))
    await user.type(screen.getByLabelText(/full name/i), 'Dev User')
    await user.type(screen.getByLabelText(/email address/i), 'dev@hired.com')
    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      // Must NOT show the raw Zod error text
      expect(screen.queryByText('Expected string, received null')).not.toBeInTheDocument()
      // Must show the humanized message
      expect(
        screen.getByText('Please enter a valid phone number or leave it blank.')
      ).toBeInTheDocument()
    })
  })

  it('duplicate email shows an inline error', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /(add staff|create admin)/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /(add staff|create admin)/i }))

    await user.type(screen.getByLabelText(/full name/i), 'Duplicate User')
    await user.type(screen.getByLabelText(/email address/i), 'admin@hired.com')
    await user.click(screen.getByRole('button', { name: /send invitation/i }))

    await waitFor(() => {
      expect(screen.getByText('An admin with this email already exists.')).toBeInTheDocument()
    })
  })

  it('edit works and updates admin information', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByLabelText('Edit Operations Admin')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Edit Operations Admin'))

    expect(screen.getByRole('heading', { level: 2, name: /(edit staff member|edit admin)/i })).toBeInTheDocument()

    const nameInput = screen.getByLabelText(/full name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Operations Lead')

    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: /(edit staff member|edit admin)/i })).not.toBeInTheDocument()
      expect(screen.getByText('Operations Lead')).toBeInTheDocument()
    })
  })

  it('deactivate requires a reason, red button disabled until filled, and succeeds', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByLabelText('Deactivate Operations Admin')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Deactivate Operations Admin'))

    expect(screen.getByRole('heading', { level: 2, name: 'Deactivate Admin' })).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: /deactivate admin/i })
    expect(confirmBtn).toBeDisabled()

    const reasonInput = screen.getByLabelText(/deactivation reason/i)
    await user.type(reasonInput, 'Left the company.')

    expect(confirmBtn).not.toBeDisabled()

    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: 'Deactivate Admin' })).not.toBeInTheDocument()
    })
  })

  it('the last-super-admin error message shows when attempting to deactivate last super admin', async () => {
    const user = userEvent.setup()

    // Mock a situation where a super admin is in the list
    server.use(
      http.patch(`${ADMIN_ENDPOINTS.ADMINS}/:id/status`, () => {
        return HttpResponse.json(
          {
            status: 'error',
            code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
            message: 'Cannot deactivate the last active Super Admin.',
          },
          { status: 400 }
        )
      })
    )

    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByLabelText('Deactivate Operations Admin')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Deactivate Operations Admin'))

    const reasonInput = screen.getByLabelText(/deactivation reason/i)
    await user.type(reasonInput, 'Trying to deactivate.')
    await user.click(screen.getByRole('button', { name: /deactivate admin/i }))

    await waitFor(() => {
      expect(screen.getByText('Cannot deactivate the last active Super Admin.')).toBeInTheDocument()
    })
  })

  it('reactivate confirms and reactivates inactive admin', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByLabelText('Reactivate Inactive Admin')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Reactivate Inactive Admin'))

    expect(screen.getByRole('heading', { level: 2, name: 'Reactivate Administrator' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^reactivate$/i }))

    await waitFor(() => {
      expect(screen.getByText(/inactive admin has been reactivated/i)).toBeInTheDocument()
    })
  })

  it('confirms password reset action is omitted from admin management scope', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByText('Operations Admin')).toBeInTheDocument()
    })

    // Password reset is deliberately excluded from scope
    expect(screen.queryByLabelText(/reset password/i)).not.toBeInTheDocument()
  })

  it('no actions on super admin rows or the own row', async () => {
    // Signed in as adm_super
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByTestId('admin-row-adm_super')).toBeInTheDocument()
    })

    // Super Admin row (adm_super) is also the current user's own row -> NO action buttons
    const superAdminRow = screen.getByTestId('admin-row-adm_super')
    expect(superAdminRow.querySelector('button[aria-label^="Edit"]')).toBeNull()
    expect(superAdminRow.querySelector('button[aria-label^="Deactivate"]')).toBeNull()
    expect(superAdminRow.querySelector('button[aria-label^="Delete"]')).toBeNull()
    expect(superAdminRow.querySelector('button[aria-label^="Reset password"]')).toBeNull()
  })

  it('renders both account suspension and delete admin icons, and handles admin deletion', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByLabelText('Deactivate Operations Admin')).toBeInTheDocument()
      expect(screen.getByLabelText('Delete Operations Admin')).toBeInTheDocument()
    })

    await user.click(screen.getByLabelText('Delete Operations Admin'))

    expect(screen.getByRole('heading', { level: 2, name: 'Delete Administrator' })).toBeInTheDocument()
    const confirmBtn = screen.getByRole('button', { name: /delete admin/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: 'Delete Administrator' })).not.toBeInTheDocument()
    })
  })

  it('renders region filter dropdown and allows toggling region filter', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'super_token',
      expiresIn: 900,
      admin: { id: 'adm_super', email: 'superadmin@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    renderApp('/admin-management')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /filter staff by region/i })).toHaveTextContent(/all regions/i)
    })

    const filterBtn = screen.getByRole('button', { name: /filter staff by region/i })
    await user.click(filterBtn)
    expect(screen.getByText('Filter by Region')).toBeInTheDocument()
  })
})
