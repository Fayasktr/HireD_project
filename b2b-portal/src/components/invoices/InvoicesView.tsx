/**
 * InvoicesView.tsx — Main view for September Invoices & Settlement Statements.
 * Starts directly with the compact stats cards, with color palette aligned to Royal Violet.
 * Provides itemized trip expense sheets, pop-up modal, and branded Tax Invoice download with HireD logo.
 */
import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt, Loader2 } from 'lucide-react';
import type {
  InvoiceStatement,
  InvoicesStats,
  InvoicesStatusFilter,
  InvoicesViewMode,
} from './invoicesTypes';
import { InvoicesKpiCards } from './InvoicesKpiCards';
import { CreditLimitCard } from '../dashboard/CreditLimitCard';
import { InvoicesToolbar } from './InvoicesToolbar';
import { InvoiceStatementCard } from './InvoiceStatementCard';
import { InvoicesFinancialMatrix } from './InvoicesFinancialMatrix';
import { WireInstructionsModal } from './WireInstructionsModal';
import { StatementTripsModal } from './StatementTripsModal';
import { TransactionLedgerTab } from './TransactionLedgerTab';
import { printOrDownloadTaxInvoice } from './invoiceDownloader';
import { getCompanyStatementById } from '../../services/statementService';
import { useCompanyStatements } from '../../hooks/useCompanyStatements';
import { toast } from '../../store/useToastStore';
import { useAuthStore } from '../../store/useAuthStore';
import './invoices.css';

const DEFAULT_EMPTY_STATS: InvoicesStats = {
  monthlyTotal: '—',
  monthlyTotalLabel: 'Monthly Total',
  completedTripsCount: 0,
  completedTripsLabel: '0 Completed Trips',
  agreedBaseTotal: '—',
  agreedBaseSubtext: 'Fixed Agreement Base',
  driverExpensesTotal: '—',
  driverExpensesSubtext: 'No expenses recorded',
};

export const InvoicesView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSubTab = searchParams.get('tab') === 'ledger' ? 'ledger' : 'statements';

  const company = useAuthStore((state) => state.company);
  const user = useAuthStore((state) => state.user);
  const companyName = company?.companyName || user?.companyName || 'Corporate Partner';

  // ── State ────────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoicesStatusFilter>('all');
  const [viewMode, setViewMode] = useState<InvoicesViewMode>('dossier');
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  // Modals state
  const [wireModalOpen, setWireModalOpen] = useState(false);
  const [selectedWireStatement, setSelectedWireStatement] = useState<InvoiceStatement | null>(null);
  const [tripsModalOpen, setTripsModalOpen] = useState(false);
  const [selectedTripsStatement, setSelectedTripsStatement] = useState<InvoiceStatement | null>(null);

  // ── Remote API Fetching via React Query (Request Deduplicated) ───────────
  const { data, isLoading } = useCompanyStatements({
    month: selectedMonth || undefined,
    page: 1,
    limit: 100,
  });

  const statements = data?.statements || [];
  const stats = data?.stats || DEFAULT_EMPTY_STATS;

  // ── Filtering Logic ──────────────────────────────────────────────────────
  const filteredStatements = useMemo(() => {
    return statements.filter((stm) => {
      // Status filter: visible statements are PUBLISHED or PAID
      if (statusFilter === 'pending' && stm.status !== 'PENDING_SETTLEMENT') return false;
      if (statusFilter === 'settled' && stm.status !== 'SETTLED') return false;

      // Search keyword filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesCode = stm.statementCode.toLowerCase().includes(q);
        const matchesBatch = stm.batchName.toLowerCase().includes(q);
        const matchesTotal = stm.netTotalFormatted.toLowerCase().includes(q);
        if (!matchesCode && !matchesBatch && !matchesTotal) {
          return false;
        }
      }

      return true;
    });
  }, [statements, searchQuery, statusFilter]);

  const allCount = statements.length;
  const pendingCount = statements.filter((s) => s.status === 'PENDING_SETTLEMENT').length;
  const settledCount = statements.filter((s) => s.status === 'SETTLED').length;

  // ── Action Handlers ──────────────────────────────────────────────────────
  const handleDownloadTaxInvoice = (stm: InvoiceStatement) => {
    printOrDownloadTaxInvoice(stm, companyName);
    toast.success(`Tax Invoice ${stm.statementCode} ready for download / printing.`);
  };

  const handleDownloadReceipt = (stm: InvoiceStatement) => {
    toast.success(`Settlement receipt for ${stm.statementCode} (${stm.utrNumber || 'NEFT'}) downloaded.`);
  };

  const handleOpenWireInstructions = (stm?: InvoiceStatement) => {
    setSelectedWireStatement(stm || null);
    setWireModalOpen(true);
  };

  const handleViewTrips = async (stm: InvoiceStatement) => {
    try {
      // If line items not yet loaded, call GET /api/v1/company/statements/{id}
      if (!stm.trips || stm.trips.length === 0) {
        const freshDetail = await getCompanyStatementById(stm.id);
        setSelectedTripsStatement(freshDetail);
      } else {
        setSelectedTripsStatement(stm);
      }
    } catch {
      setSelectedTripsStatement(stm);
    }
    setTripsModalOpen(true);
  };

  return (
    <div className="inv-page">
      {/* 1. Starts directly with the compact Stats Cards (heading & subtext removed per user request) */}
      <InvoicesKpiCards
        stats={stats}
        onOpenSeptemberTrips={filteredStatements[0] ? () => handleViewTrips(filteredStatements[0]) : undefined}
      />

      {/* Revolving Credit Limit Overview */}
      <div className="mb-5">
        <CreditLimitCard compact />
      </div>

      {/* Sub-tabs: Statements vs Transaction Ledger */}
      <div className="flex items-center gap-2 mb-4 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setSearchParams({})}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeSubTab === 'statements'
              ? 'bg-[#6F2794] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Statements
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'ledger' })}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeSubTab === 'ledger'
              ? 'bg-[#6F2794] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Transaction Ledger
        </button>
      </div>

      {activeSubTab === 'ledger' ? (
        <TransactionLedgerTab />
      ) : (
        <>
          {/* 2. Toolbar: Search, Month selector, Status Tabs, View Switcher */}
      <InvoicesToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        allCount={allCount}
        pendingCount={pendingCount}
        settledCount={settledCount}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
      />

      {/* 3. Statement Dossier Cards OR Financial Matrix */}
      {isLoading ? (
        <div className="inv-empty-card py-16 flex flex-col items-center justify-center">
          <Loader2 size={32} className="text-purple-700 animate-spin mb-3" />
          <p className="text-sm font-medium text-slate-600">Loading company invoices &amp; statements...</p>
        </div>
      ) : viewMode === 'dossier' ? (
        <div className="space-y-4">
          {filteredStatements.length === 0 ? (
            <div className="inv-empty-card">
              <div className="inv-empty-icon-wrap">
                <Receipt size={30} className="text-purple-700" />
              </div>
              <h3 className="inv-empty-title">No Invoices Available</h3>
              <p className="inv-empty-desc">
                {selectedMonth
                  ? `There are no published or paid invoice statements available for ${selectedMonth}.`
                  : 'There are no published or paid invoice statements available for your company account.'}
              </p>
            </div>
          ) : (
            filteredStatements.map((stm) => (
              <InvoiceStatementCard
                key={stm.id}
                statement={stm}
                onDownloadTaxInvoice={handleDownloadTaxInvoice}
                onViewTrips={handleViewTrips}
                onOpenWireInstructions={handleOpenWireInstructions}
                onDownloadReceipt={handleDownloadReceipt}
              />
            ))
          )}
        </div>
      ) : (
        <InvoicesFinancialMatrix
          statements={filteredStatements}
          onDownloadTaxInvoice={handleDownloadTaxInvoice}
          onViewTrips={handleViewTrips}
        />
      )}
        </>
      )}

      {/* 4. Wire Instructions Modal */}
      <WireInstructionsModal
        isOpen={wireModalOpen}
        onClose={() => setWireModalOpen(false)}
        statementCode={selectedWireStatement?.statementCode}
        amount={selectedWireStatement?.outstandingFormatted ?? selectedWireStatement?.netTotalFormatted}
      />

      {/* 6. September Completed Trips & Driver Expenses Pop-Up Modal */}
      <StatementTripsModal
        isOpen={tripsModalOpen}
        onClose={() => setTripsModalOpen(false)}
        statement={selectedTripsStatement}
        companyName={companyName}
      />
    </div>
  );
};
