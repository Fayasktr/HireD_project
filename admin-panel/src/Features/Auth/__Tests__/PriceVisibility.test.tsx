import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'

describe('Price Visibility & Financial Masking (PRD FR-104)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      admin: null,
      accessToken: null,
      status: 'unauthenticated',
    })
  })

  it('masks amounts for Operations Executive (OPS_EXECUTIVE)', () => {
    useAuthStore.setState({
      admin: {
        id: 'ops-1',
        name: 'Ops Officer',
        email: 'ops@hired.com',
        role: 'OPS_EXECUTIVE',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    render(
      <div data-testid="container">
        <MaskedAmount amount={2500} showLockIcon />
      </div>
    )

    // Should NOT show actual amount
    expect(screen.queryByText('₹2,500')).not.toBeInTheDocument()
    // Should show masked characters
    expect(screen.getByText('₹••••••')).toBeInTheDocument()
  })

  it('masks amounts for HR Specialist (HR)', () => {
    useAuthStore.setState({
      admin: {
        id: 'hr-1',
        name: 'HR Lead',
        email: 'hr@hired.com',
        role: 'HR',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    render(<MaskedAmount amount={4800} />)

    expect(screen.queryByText('₹4,800')).not.toBeInTheDocument()
    expect(screen.getByText('₹••••••')).toBeInTheDocument()
  })

  it('reveals actual formatted currency for Accounts (ACCOUNTS)', () => {
    useAuthStore.setState({
      admin: {
        id: 'acc-1',
        name: 'Finance Manager',
        email: 'finance@hired.com',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    render(<MaskedAmount amount={15000} />)

    expect(screen.getByText('₹15,000')).toBeInTheDocument()
    expect(screen.queryByText('₹••••••')).not.toBeInTheDocument()
  })

  it('reveals actual formatted currency for Admin (ADMIN)', () => {
    useAuthStore.setState({
      admin: {
        id: 'admin-1',
        name: 'Operations Admin',
        email: 'admin@hired.com',
        role: 'ADMIN',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    render(<MaskedAmount amount={3500} />)

    expect(screen.getByText('₹3,500')).toBeInTheDocument()
  })

  it('reveals actual formatted currency for Super Admin (SUPER_ADMIN)', () => {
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

    render(<MaskedAmount amount={99999} />)

    expect(screen.getByText('₹99,999')).toBeInTheDocument()
  })

  it('reveals actual formatted currency for Regional Lead (LEAD_HEAD)', () => {
    useAuthStore.setState({
      admin: {
        id: 'lead-1',
        name: 'Region Lead',
        email: 'lead@hired.com',
        role: 'LEAD_HEAD',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    render(<MaskedAmount amount={7200} />)

    expect(screen.getByText('₹7,200')).toBeInTheDocument()
  })
})
