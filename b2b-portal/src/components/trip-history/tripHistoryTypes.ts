/**
 * Trip History & Audit Archive — Domain Types
 * Interface Segregation Principle: each type is purpose-scoped.
 */

export type TripStatus = 'COMPLETED' | 'CANCELLED' | 'IN_PROGRESS';
export type TripCategory = 'AIRPORT_DROP' | 'AIRPORT_PICKUP' | 'EXECUTIVE_SHIFT' | 'EMPLOYEE_COMMUTE' | 'OUTSTATION' | 'AD_HOC';

// ── Core Trip Record ───────────────────────────────────────────────────────
export interface TripMilestone {
  time: string;
  event: string;
  detail: string;
}

export interface TripExpense {
  label: string;
  note?: string;
  amount: number;
  hasScan?: boolean;
}

export interface DriverRecord {
  name: string;
  vehicle: string;
  licenseNo: string;
  dlBadge: string;
  verified: boolean;
  rating?: string;
}

export interface HistoryTrip {
  id: string;
  refCode: string;             // e.g. #TRP-8492
  category: TripCategory;
  categoryDisplay: string;
  status: TripStatus;
  date: string;                // ISO string
  dateLabel: string;           // e.g. "Sep 28, 2026 • 15:18 HRS"
  duration: string;            // e.g. "42 mins"
  otpCode: string;             // e.g. "8 4 9 2"
  otpSubtext?: string;         // e.g. "Verified at Terminal 3 Gate 4 • Geofence Match 100%"
  origin: { label: string; address: string; time?: string };
  destination: { label: string; address: string; time?: string };
  routeBadge?: string;         // e.g. "28.4 km • 42 mins • On schedule"
  passenger: { name: string; department: string; designation?: string };
  driver: DriverRecord;
  vehicle: { name: string; plate: string; category: string };
  fareBase: number;
  fareTotal: number;
  fareLabel: string;           // e.g. "₹1,850.00"
  fareExtraBadge?: string;     // e.g. "+ ₹150 Tolls Included" or "+ ₹350 Receipts" or "Fixed Shift Rate"
  billingNote?: string;        // e.g. "Billed in Sept Statement #STM-2026-09"
  hasReceipts: boolean;
  receiptCount?: number;
  milestones: TripMilestone[];
  expenses: TripExpense[];
  otpAuditNote: string;
  allocationCode: string;
  costCenter: string;
  gpsVerified: boolean;
  adminVerified: boolean;
}

// ── Segregated Card View Model (Interface Segregation Principle) ─────────────
export type TripCardData = Pick<
  HistoryTrip,
  | 'id'
  | 'refCode'
  | 'categoryDisplay'
  | 'dateLabel'
  | 'origin'
  | 'destination'
  | 'driver'
  | 'vehicle'
  | 'fareLabel'
  | 'fareBase'
  | 'fareTotal'
  | 'fareExtraBadge'
  | 'billingNote'
  | 'routeBadge'
  | 'duration'
  | 'expenses'
>;

// ── KPI Stats ─────────────────────────────────────────────────────────────
export interface TripHistoryStats {
  totalReconciled: string;
  tripCount: number;
  otpVerifiedPct: number;
  otpVerifiedCount: number;
  otpTotalCount: number;
  avgDurationMins: number;
  avgDistanceKm: number;
  tollsTotal: string;
  pendingReceiptCount: number;
}

// ── Filter State ──────────────────────────────────────────────────────────
export interface TripHistoryFilters {
  search: string;
  period: 'this_month' | 'last_month' | 'last_3_months' | 'all';
  vehicle: string;
  costCenter: string;
}

export type TripHistoryViewMode = 'ledger' | 'itinerary' | 'empty';
