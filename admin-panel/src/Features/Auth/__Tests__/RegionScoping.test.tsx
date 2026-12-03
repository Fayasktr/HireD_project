import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useRegionStore } from '@/Store/UseRegionStore'
import { RegionSelector } from '@/Components/Layout/RegionSelector'

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('Region Scoping & Multi-Region Selector (PRD FR-201 to FR-205)', () => {
  beforeEach(() => {
    useRegionStore.setState({
      selectedRegions: [],
    })
    useAuthStore.setState({
      admin: null,
      accessToken: null,
      status: 'unauthenticated',
    })
  })

  it('allows Super Admin to view all system hubs', async () => {
    useAuthStore.setState({
      admin: {
        id: 'sa-1',
        name: 'Super Admin',
        email: 'super@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
      status: 'authenticated',
    })

    renderWithClient(<RegionSelector />)

    // Trigger pill shows all active backend regions count once loaded
    expect(await screen.findByText(/All Regions \(\d+\)/)).toBeInTheDocument()

    // Click trigger pill to open menu
    fireEvent.click(screen.getByTitle('Filter operations by region'))

    // Backend regions should be listed
    expect(await screen.findByText('Mumbai')).toBeInTheDocument()
    expect(screen.getByText('Bengaluru')).toBeInTheDocument()
  })

  it('scopes standard staff to their assigned regions only', () => {
    useAuthStore.setState({
      admin: {
        id: 'admin-south-1',
        name: 'South Admin',
        email: 'south@hired.com',
        role: 'ADMIN',
        isSuperAdmin: false,
        regions: ['Bengaluru', 'Chennai'],
      },
      status: 'authenticated',
    })

    renderWithClient(<RegionSelector />)

    // Default trigger label for 2 assigned regions
    expect(screen.getByText('All Regions (2)')).toBeInTheDocument()

    // Open dropdown
    fireEvent.click(screen.getByTitle('Filter operations by region'))

    expect(screen.getByText('Bengaluru')).toBeInTheDocument()
    expect(screen.getByText('Chennai')).toBeInTheDocument()
    // Should NOT see unassigned regions like Mumbai or Kolkata
    expect(screen.queryByText('Mumbai')).not.toBeInTheDocument()
    expect(screen.queryByText('Kolkata')).not.toBeInTheDocument()
  })

  it('toggles region selection and updates state', async () => {
    useAuthStore.setState({
      admin: {
        id: 'sa-1',
        name: 'Super Admin',
        email: 'super@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
      status: 'authenticated',
    })

    renderWithClient(<RegionSelector />)

    expect(await screen.findByText(/All Regions \(\d+\)/)).toBeInTheDocument()

    // Open dropdown
    fireEvent.click(screen.getByTitle('Filter operations by region'))

    // Click on "Mumbai" to toggle
    fireEvent.click(await screen.findByText('Mumbai'))

    // Active state should now reflect Mumbai
    expect(useRegionStore.getState().selectedRegions).toContain('Mumbai')
  })
})
