/**
 * Invoices & Settlement Statements — Domain Types
 * Interface Segregation Principle: Clean, purpose-scoped definitions.
 */

export type StatementStatus = 'PENDING_SETTLEMENT' | 'SETTLED' | 'PROCESSING';

export interface AdminSignOff {
  adminName: string;
  role: string;
  timestampUtc: string;
  scope: string;
}

export interface DualAdminAudit {
  hash: string;
  admin1: AdminSignOff;
  admin2: AdminSignOff;
  verificationNote: string;
}

export interface ItemizedTripExpense {
  toll: number;
  parking: number;
  permitOrOther: number;
  details?: string;
}

export interface SeptemberTripRecord {
  id: string;
  tripCode: string;             // e.g. "#TRP-260901-01"
  date: string;                 // e.g. "01 Sep 2026, 09:15 AM"
  pickup: string;               // e.g. "ABC Tech HQ, Gate 3"
  destination: string;          // e.g. "Kempegowda International Airport T2"
  passengerName: string;        // e.g. "Samir Jenkins (VP Sales)"
  vehicle: string;              // e.g. "Toyota Innova Crysta"
  vehiclePlate: string;         // e.g. "KA 01 MJ 4920"
  driverName: string;           // e.g. "Rajan Pillai"
  driverPhone?: string;
  status: 'COMPLETED';
  otp: string;                  // e.g. "8492"
  agreedBaseAmount: number;     // Contract-agreed base rate
  expenses: ItemizedTripExpense;// Separated driver-side expenses
  totalExpenses: number;        // toll + parking + permitOrOther
  tripTotal: number;            // agreedBaseAmount + totalExpenses
}

export interface StatementBreakdown {
  baseFare: number;             // Total contract agreed amount
  tollsParking: number;         // Total driver expenses (tolls + parking + other)
  tollTotal: number;            // Itemized tolls sum
  parkingTotal: number;         // Itemized parking sum
  otherExpensesTotal: number;   // Itemized other/permit expenses sum
  totalMonthlyAmount: number;   // baseFare + tollsParking
  subtotalBeforeTax?: number;
  gstTax?: number;
  gstRate?: string;
}

export interface InvoiceStatement {
  id: string;
  statementCode: string;          // e.g. "#STM-2026-09"
  batchName: string;              // e.g. "September 2026 Consolidated Statement"
  billingCycle: string;           // e.g. "Sep 1, 2026 – Sep 30, 2026"
  status: StatementStatus;
  reconciledTripsCount: number;
  dueDateLabel?: string;          // e.g. "Due: Oct 15, 2026 (in 10 days)"
  settledDateLabel?: string;
  paymentMethod?: string;
  utrNumber?: string;
  generatedDateLabel: string;     // e.g. "Generated: Oct 1, 2026, 09:30 IST"
  tierBadge?: string;             // e.g. "B2B Corporate Tier 1"
  dualAdminAudit: DualAdminAudit;
  outstandingFormatted?: string;
  creditNoteTotal?: number;
  refundTotal?: number;
  netTotal: number;
  netTotalFormatted: string;      // e.g. "₹74,340.00"
  breakdown: StatementBreakdown;
  trips: SeptemberTripRecord[];
  hasSettlementReceipt?: boolean;
}

export interface InvoicesStats {
  monthlyTotal: string;
  monthlyTotalLabel: string;
  completedTripsCount: number;
  completedTripsLabel: string;
  agreedBaseTotal: string;
  agreedBaseSubtext: string;
  driverExpensesTotal: string;
  driverExpensesSubtext: string;
}

export type InvoicesStatusFilter = 'all' | 'pending' | 'settled';
export type InvoicesViewMode = 'dossier' | 'matrix';

export interface InvoicesFilterState {
  search: string;
  status: InvoicesStatusFilter;
  viewMode: InvoicesViewMode;
}
