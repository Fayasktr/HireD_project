import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TransactionLedgerTab } from '../components/invoices/TransactionLedgerTab';
import * as transactionService from '../services/transactionService';
import { useAuthStore } from '../store/useAuthStore';

function renderLedgerTab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TransactionLedgerTab />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('TransactionLedgerTab (Company Financial Ledger)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'test-company-token',
      status: 'authenticated',
      isAuthenticated: true,
      company: {
        id: 'comp-1',
        companyName: 'Acme Logistics',
        contactEmail: 'ops@acme.com',
      },
    });
  });

  it('renders summary KPIs, debit/credit rows with UTR, and Load more pagination', async () => {
    const ledgerSpy = vi.spyOn(transactionService, 'getCompanyTransactionsApi').mockResolvedValue({
      transactions: [
        {
          id: 'tx-1',
          transactionCode: 'TXN-2026-001',
          type: 'DEBIT',
          category: 'COMPANY_INVOICE_CHARGE',
          amount: '25000',
          currency: 'INR',
          description: 'November Monthly Statement STM-2026-11-001',
          createdAt: '2026-11-26T10:00:00.000Z',
        },
        {
          id: 'tx-2',
          transactionCode: 'TXN-2026-002',
          type: 'CREDIT',
          category: 'COMPANY_SETTLEMENT',
          amount: '15000',
          currency: 'INR',
          description: 'NEFT Settlement',
          utrNumber: 'UTR99887766',
          createdAt: '2026-11-27T10:00:00.000Z',
        },
      ],
      total: 3,
      nextCursor: 'tx-2',
      summary: {
        credits: '15000',
        debits: '25000',
        netMovement: '-10000',
        currency: 'INR',
      },
      balance: '-10000',
    });

    renderLedgerTab();

    expect(await screen.findByText('TXN-2026-001')).toBeInTheDocument();
    expect(screen.getByText('TXN-2026-002')).toBeInTheDocument();
    expect(screen.getByText('UTR99887766')).toBeInTheDocument();
    expect(screen.getByText('-₹25,000')).toBeInTheDocument();
    expect(screen.getByText('+₹15,000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Load more/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
    await waitFor(() => {
      expect(ledgerSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'CREDIT', limit: 20 }),
        expect.anything()
      );
    });
  });

  it('renders clean empty state when no transactions exist', async () => {
    vi.spyOn(transactionService, 'getCompanyTransactionsApi').mockResolvedValue({
      transactions: [],
      total: 0,
      nextCursor: null,
      summary: { credits: '0', debits: '0', netMovement: '0', currency: 'INR' },
      balance: '0',
    });

    renderLedgerTab();

    expect(await screen.findByText('No ledger transactions yet')).toBeInTheDocument();
  });
});
