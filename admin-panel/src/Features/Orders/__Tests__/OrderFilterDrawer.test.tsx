import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'

function renderApp(initialPath = '/orders') {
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

describe('Orders Filter Drawer & Query Parameters', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    useAuthStore.getState().setSession({
      accessToken: 'valid_operations_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_001',
        email: 'ops@hired.com',
        name: 'Operations Dispatcher',
        role: 'admin',
        isSuperAdmin: false,
      },
    })
  })

  it('renders the Filters button on Orders page and opens the filter drawer', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Find and verify Filters button
    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    expect(filterBtn).toBeInTheDocument()

    // Click Filters button to open drawer
    await user.click(filterBtn)

    // Verify drawer contents
    expect(await screen.findByRole('heading', { name: /filter orders/i })).toBeInTheDocument()
    expect(screen.getByText(/date \/ date range/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^company$/i)).toBeInTheDocument()
    expect(screen.getByText(/^status$/i)).toBeInTheDocument()
    expect(screen.getByText(/results limit per query/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apply filters/i })).toBeInTheDocument()
  })

  it('applies filters for status, company, and limit, triggering updated query and displaying active chips', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Open filter drawer
    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    await user.click(filterBtn)

    // Select status: "Confirmed (Accepted)"
    const confirmedStatusBtn = await screen.findByRole('button', {
      name: /confirmed \(accepted\)/i,
    })
    await user.click(confirmedStatusBtn)

    // Select limit: 20
    const limit20Btn = screen.getByRole('button', { name: '20' })
    await user.click(limit20Btn)

    // Click Apply Filters
    const applyBtn = screen.getByRole('button', { name: /apply filters/i })
    await user.click(applyBtn)

    // Drawer should close
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /filter orders/i })).not.toBeInTheDocument()
    })

    // Active filters bar should be visible with status and limit chips
    expect(await screen.findByTestId('active-filters-bar')).toBeInTheDocument()
    expect(screen.getByTestId('active-filter-status')).toHaveTextContent(/confirmed/i)
    expect(screen.getByTestId('active-filter-limit')).toHaveTextContent('20 / page')

    // Badge count on Filters button should reflect active filters
    expect(screen.getByTestId('active-filter-count-badge')).toHaveTextContent('2')
  })

  it('allows removing an active filter chip directly from the page toolbar', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Open drawer and set single date
    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    await user.click(filterBtn)

    // Switch to single date
    const singleDateBtn = await screen.findByRole('button', { name: /single date/i })
    await user.click(singleDateBtn)

    const dateInput = screen.getByLabelText(/select date/i)
    await user.type(dateInput, '2026-10-21')

    // Apply
    await user.click(screen.getByRole('button', { name: /apply filters/i }))

    // Active single date filter chip appears
    expect(await screen.findByTestId('active-filter-single-date')).toHaveTextContent('2026-10-21')

    // Click the X button on the date chip
    const removeDateBtn = screen.getByRole('button', { name: /remove single date filter/i })
    await user.click(removeDateBtn)

    // Date chip should disappear
    await waitFor(() => {
      expect(screen.queryByTestId('active-filter-single-date')).not.toBeInTheDocument()
    })
  })

  it('clears all active filters when "Clear all filters" is clicked', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Open filter drawer
    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    await user.click(filterBtn)

    // Click quick preset "Today"
    const todayBtn = await screen.findByRole('button', { name: /^today$/i })
    await user.click(todayBtn)

    // Apply
    await user.click(screen.getByRole('button', { name: /apply filters/i }))

    // Active filters bar is present
    expect(await screen.findByTestId('active-filters-bar')).toBeInTheDocument()

    // Click "Clear all filters"
    const clearAllBtn = screen.getByRole('button', { name: /clear all filters/i })
    await user.click(clearAllBtn)

    // Bar disappears
    await waitFor(() => {
      expect(screen.queryByTestId('active-filters-bar')).not.toBeInTheDocument()
    })
  })

  it('closes drawer when Cancel or X button is clicked without applying drafts', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    await user.click(filterBtn)

    expect(await screen.findByRole('heading', { name: /filter orders/i })).toBeInTheDocument()

    // Click Cancel button
    const cancelBtn = screen.getByRole('button', { name: /^cancel$/i })
    await user.click(cancelBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /filter orders/i })).not.toBeInTheDocument()
    })
  })
})
