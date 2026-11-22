/**
 * Maker-Checker (Dual-Control) Framework Types.
 * Defines governance entities, status lifecycles, and audit records.
 * Strictly enforces Separation of Duty (Maker != Checker).
 */

export type ApprovalStatus =
  | 'DRAFT'
  | 'PENDING_MAKER'
  | 'PENDING_CHECKER'
  | 'APPROVED'
  | 'REJECTED'

export type ApprovalEntityType =
  | 'STATEMENT'
  | 'BACKDATED_TRIP'
  | 'CREDIT_LIMIT_OVERRIDE'
  | 'PRICE_CHART'
  | 'DISCREPANCY_DECISION'
  | 'OUTSOURCED_SHARE'

export interface ApprovalItem {
  id: string
  entityType: ApprovalEntityType
  entityReference: string
  title: string
  description?: string
  status: ApprovalStatus
  region?: string
  makerId: string
  makerName: string
  makerRole: string
  makerNote?: string
  makerSignedAt?: string
  checkerId?: string
  checkerName?: string
  checkerNote?: string
  checkerSignedAt?: string
  createdAt: string
  /** ISO timestamp for 3-hour operational SLA (PRD FR-406) */
  slaDeadline?: string
  /** Formatted financial amount or summary (if applicable) */
  financialAmount?: number
}
