import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompanyProfilePage } from '../pages/CompanyProfilePage';
import * as authService from '../services/authService';
import { rateCardService } from '../services/rateCardService';
import { useAuthStore } from '../store/useAuthStore';

function renderProfilePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/profile']}>
        <CompanyProfilePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CompanyProfilePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'test-token',
      user: {
        email: 'ops@acme.com',
        role: 'Operations Lead',
        companyName: 'Acme Logistics',
      },
      company: {
        id: 'comp-12345678',
        companyName: 'Acme Logistics',
        contactEmail: 'ops@acme.com',
        isActive: true,
        regions: [{ id: 'reg-1', name: 'Angamaly', code: 'ANGAMALY' }],
      },
    });

    vi.spyOn(authService, 'getCompanyProfileApi').mockResolvedValue({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: {
        company: {
          id: 'comp-12345678',
          companyName: 'Acme Logistics',
          contactPerson: 'Venkidesh',
          contactPhone: '+919876543210',
          contactEmail: 'ops@acme.com',
          address: 'Kakkanad, Kochi, Kerala',
          isActive: true,
          regions: [{ id: 'reg-1', name: 'Angamaly', code: 'ANGAMALY' }],
        },
        totalPasskeys: 2,
        lastLogin: '2026-11-28T10:00:00.000Z',
      } as any,
    });

    vi.spyOn(rateCardService, 'getCreditStatus').mockResolvedValue({
      companyId: 'comp-12345678',
      creditLimit: 100000,
      usedCredit: 25000,
      reservedCredit: 5000,
      availableCredit: 70000,
      isCreditExceeded: false,
    });
  });

  it('renders read-only company details, regions, credit summary, and contact details without ID, last login, or passkeys', async () => {
    renderProfilePage();

    expect(await screen.findByText('Kakkanad, Kochi, Kerala')).toBeInTheDocument();
    expect(screen.getByText('Angamaly')).toBeInTheDocument();
    expect(screen.queryByText('(ANGAMALY)')).not.toBeInTheDocument();
    expect(screen.getByText('Revolving Credit Limit')).toBeInTheDocument();

    // Primary contact is read-only by default (no Save button visible)
    expect(screen.getByText('Venkidesh')).toBeInTheDocument();
    expect(screen.getByText('+919876543210')).toBeInTheDocument();
    expect(screen.getByText('ops@acme.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save contact details/i })).not.toBeInTheDocument();

    // Removed clutter
    expect(screen.queryByText(/corporate partner account/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/last login/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/passkey/i)).not.toBeInTheDocument();

    // Sidebar bottom Sign Out button is present
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('switches primary contact to editable mode when clicking Edit and opens password modal on Update Password', async () => {
    renderProfilePage();

    fireEvent.click(await screen.findByRole('button', { name: /^edit$/i }));
    expect(screen.getByLabelText('Primary Contact Name')).toHaveValue('Venkidesh');
    expect(screen.getByRole('button', { name: /save contact details/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('button', { name: /save contact details/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /update password/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
