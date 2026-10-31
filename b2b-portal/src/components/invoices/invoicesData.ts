/**
 * Invoices & Settlement Statements — September Month Data & Financial Calculations
 * Strictly scoped to the September 2026 billing cycle per specification.
 * Initialized to empty baseline (no bills, empty stats) for fast load.
 */
import type {
  InvoiceStatement,
  InvoicesStats,
  SeptemberTripRecord,
  StatementBreakdown,
} from './invoicesTypes';

/**
 * Itemized trip expense record schema definition:
 * Each trip record contains:
 * - agreedBaseAmount: Contract fixed fare
 * - expenses: { toll: 0, parking: 0, permitOrOther: 0, details: '' }
 * - totalExpenses: Sum of toll + parking + permit
 * - tripTotal: agreedBaseAmount + totalExpenses
 */
export const SEPTEMBER_COMPLETED_TRIPS: SeptemberTripRecord[] = [];

// Calculate exact mathematical totals for September (Agreed Base + Driver Expenses, zero GST)
const totalAgreedBase = SEPTEMBER_COMPLETED_TRIPS.reduce((sum, t) => sum + t.agreedBaseAmount, 0);
const totalTolls = SEPTEMBER_COMPLETED_TRIPS.reduce((sum, t) => sum + t.expenses.toll, 0);
const totalParking = SEPTEMBER_COMPLETED_TRIPS.reduce((sum, t) => sum + t.expenses.parking, 0);
const totalOther = SEPTEMBER_COMPLETED_TRIPS.reduce((sum, t) => sum + t.expenses.permitOrOther, 0);
const totalDriverExpenses = totalTolls + totalParking + totalOther;
const grandNetTotal = totalAgreedBase + totalDriverExpenses;

export const SEPTEMBER_BREAKDOWN: StatementBreakdown = {
  baseFare: totalAgreedBase,
  tollsParking: totalDriverExpenses,
  tollTotal: totalTolls,
  parkingTotal: totalParking,
  otherExpensesTotal: totalOther,
  totalMonthlyAmount: grandNetTotal,
};

export const SEPTEMBER_STATEMENT: InvoiceStatement = {
  id: 'stm-2026-09',
  statementCode: '#STM-2026-09',
  batchName: 'September 2026 Consolidated Statement',
  billingCycle: 'Billing Cycle: Sep 1, 2026 – Sep 30, 2026',
  status: 'PENDING_SETTLEMENT',
  reconciledTripsCount: SEPTEMBER_COMPLETED_TRIPS.length,
  dueDateLabel: 'No pending dues',
  gstin: '29AABCU9603R1ZM',
  generatedDateLabel: 'Generated: Oct 1, 2026, 09:30 IST',
  tierBadge: 'B2B Corporate Tier 1',
  dualAdminAudit: {
    hash: 'e49b..7c1',
    admin1: {
      adminName: 'Operations Controller',
      role: 'Operations Controller',
      timestampUtc: '09:36 UTC',
      scope: 'Operations Controller • Batch Creation & Trip Telemetry',
    },
    admin2: {
      adminName: 'Senior Finance Auditor',
      role: 'Senior Finance Auditor',
      timestampUtc: '14:15 UTC',
      scope: 'Senior Finance Auditor • Rate Card, Tolls & Expenses Verified',
    },
    verificationNote: 'No passenger drop-off OTPs recorded for this cycle.',
  },
  netTotal: grandNetTotal,
  netTotalFormatted: `₹${grandNetTotal.toLocaleString('en-IN')}.00`,
  breakdown: SEPTEMBER_BREAKDOWN,
  trips: SEPTEMBER_COMPLETED_TRIPS,
  hasSettlementReceipt: false,
};

// EMPTY: no bills shown in the invoice statements list
export const INVOICE_STATEMENTS_MOCK: InvoiceStatement[] = [];

// Empty stats cards (no numbers)
export const INVOICES_KPI_STATS: InvoicesStats = {
  monthlyTotal: '—',
  monthlyTotalLabel: 'September Monthly Total',
  completedTripsCount: 0,
  completedTripsLabel: '0 Completed Trips',
  agreedBaseTotal: '—',
  agreedBaseSubtext: 'Fixed Agreement Base',
  driverExpensesTotal: '—',
  driverExpensesSubtext: 'No expenses recorded',
};

export const BANK_WIRE_DETAILS = {
  beneficiaryName: 'HireD Mobility Technologies Pvt Ltd',
  bankName: 'HDFC Bank Ltd',
  branch: 'Koramangala 4th Block, Bangalore',
  accountNumber: '50200088991244',
  virtualAccountCode: 'HIRED-CORP-ABC889',
  ifscCode: 'HDFC0001755',
  micrCode: '560240018',
  accountType: 'Current Account',
  currency: 'INR',
  corporateSupportEmail: 'billing-finance@hiredmobility.com',
};
