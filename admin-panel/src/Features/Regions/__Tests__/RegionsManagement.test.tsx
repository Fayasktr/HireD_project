import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RegionsManagementCard } from '../Components/RegionsManagementCard'
import { resetTestDatabase } from '@/Test/Handlers'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { renderHook } from '@testing-library/react'

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <RegionsManagementCard />
      </QueryClientProvider>
    ),
    queryClient,
  }
}

describe('Operational Regions Management Suite (docs/api/platform/regions.md)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'test-super-token',
      expiresIn: 900,
      admin: {
        id: 'adm-super',
        email: 'superadmin@hired.com',
        name: 'Root Super Admin',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
    })
  })

  it('renders operational regions management table with seeded regions', async () => {
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Operational Regions Management')).toBeInTheDocument()
      expect(screen.getAllByText('NCR').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
      expect(screen.getByText('Bengaluru')).toBeInTheDocument()
    })

    expect(screen.getByText('MUM_01')).toBeInTheDocument()
    expect(screen.getByText('BLR_01')).toBeInTheDocument()
    expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(3)
  })

  it('filters regions by search query', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/search by name or code/i)
    await user.type(searchInput, 'BLR')

    await waitFor(() => {
      expect(screen.getByText('Bengaluru')).toBeInTheDocument()
      expect(screen.queryByText('Mumbai')).not.toBeInTheDocument()
      expect(screen.queryByText('NCR')).not.toBeInTheDocument()
    })
  })

  it('creates a new region with auto-uppercased code', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /add region/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /add region/i }))

    expect(screen.getByRole('heading', { level: 2, name: /create operating region/i })).toBeInTheDocument()

    const nameInput = screen.getByLabelText(/region name/i)
    const codeInput = screen.getByLabelText(/region code/i)

    await user.type(nameInput, 'Ernakulam')
    await user.type(codeInput, 'ekm_01')

    // Code input should automatically display uppercase
    expect(codeInput).toHaveValue('EKM_01')

    await user.click(screen.getByRole('button', { name: /create region/i }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: /create operating region/i })).not.toBeInTheDocument()
      expect(screen.getByText('Ernakulam')).toBeInTheDocument()
      expect(screen.getByText('EKM_01')).toBeInTheDocument()
    })
  })

  it('validates minimum length and code pattern', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /add region/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /add region/i }))

    const nameInput = screen.getByLabelText(/region name/i)
    const codeInput = screen.getByLabelText(/region code/i)

    await user.type(nameInput, 'A')
    await user.type(codeInput, 'X!')

    await user.click(screen.getByRole('button', { name: /create region/i }))

    expect(await screen.findByText(/region name must be between 2 and 120 characters/i)).toBeInTheDocument()
  })

  it('displays duplicate entity error when code or name already exists', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /add region/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /add region/i }))

    const nameInput = screen.getByLabelText(/region name/i)
    const codeInput = screen.getByLabelText(/region code/i)

    // NCR already exists in seeded test database
    await user.type(nameInput, 'NCR')
    await user.type(codeInput, 'NCR_NEW')

    await user.click(screen.getByRole('button', { name: /create region/i }))

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument()
  })

  it('edits an existing region', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    })

    const editButtons = screen.getAllByTitle(/edit region details/i)
    await user.click(editButtons[1]) // Click Mumbai

    expect(screen.getByRole('heading', { level: 2, name: /edit operating region/i })).toBeInTheDocument()

    const nameInput = screen.getByLabelText(/region name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Mumbai Metro Area')

    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: /edit operating region/i })).not.toBeInTheDocument()
      expect(screen.getByText('Mumbai Metro Area')).toBeInTheDocument()
    })
  })

  it('toggles region active/inactive status', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    })

    const toggleButtons = screen.getAllByTitle(/deactivate region/i)
    await user.click(toggleButtons[0]) // Deactivate first region

    await waitFor(() => {
      expect(screen.getByText('Inactive')).toBeInTheDocument()
    })
  })

  it('dynamically scopes available regions in useActiveRegions hook for Super Admin', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    const { result } = renderHook(() => useActiveRegions(), { wrapper })

    await waitFor(() => {
      expect(result.current.availableRegions).toContain('NCR')
      expect(result.current.availableRegions).toContain('Mumbai')
      expect(result.current.availableRegions).toContain('Bengaluru')
    })
  })
})
