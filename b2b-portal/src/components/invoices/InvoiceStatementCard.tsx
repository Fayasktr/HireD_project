/**
 * InvoiceStatementCard.tsx — Sleek, compact statement card in royal violet brand palette.
 * Low vertical profile, responsive 2-column desktop layout that collapses cleanly on mobile.
 */
import React from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  CreditCard,
} from 'lucide-react';
import type { InvoiceStatement } from './invoicesTypes';

interface Props {
  statement: InvoiceStatement;
  onDownloadTaxInvoice: (stm: InvoiceStatement) => void;
  onViewTrips: (stm: InvoiceStatement) => void;
  onOpenWireInstructions?: (stm: InvoiceStatement) => void;
  onDownloadReceipt?: (stm: InvoiceStatement) => void;
}

export const InvoiceStatementCard: React.FC<Props> = ({
  statement,
  onDownloadTaxInvoice,
  onViewTrips,
}) => {
  const isPending = statement.status === 'PENDING_SETTLEMENT';

  return (
    <div className="inv-statement-card">
      {/* ── Column 1: Batch Meta ───────────────────────── */}
      <div className="inv-col-batch">
        <div>
          <div className="inv-batch-tags">
            <span className="inv-stm-code-badge">{statement.statementCode}</span>
            <span className={`inv-status-pill ${isPending ? 'pending' : 'settled'}`}>
              <span className={`inv-status-dot ${isPending ? 'pending' : 'settled'}`} />
              <span>{isPending ? 'PENDING SETTLEMENT' : 'SETTLED'}</span>
            </span>
          </div>

          <h3 className="inv-batch-title">{statement.batchName}</h3>
        </div>

        <div className="inv-batch-meta-list">
          {isPending && statement.dueDateLabel && (
            <div className="inv-batch-meta-item due">
              <Calendar size={13} className="text-amber-600 shrink-0" />
              <span>{statement.dueDateLabel}</span>
            </div>
          )}

          {!isPending && statement.settledDateLabel && (
            <div className="inv-batch-meta-item settled">
              <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
              <span>{statement.settledDateLabel}</span>
            </div>
          )}

          {statement.utrNumber && (
            <div className="inv-batch-meta-item">
              <CreditCard size={13} className="text-slate-400 shrink-0" />
              <span className="font-mono text-xs">{statement.utrNumber}</span>
            </div>
          )}
        </div>

        <div className="inv-col-footer">
          <span>{isPending ? statement.generatedDateLabel : 'Archived & Reconciled'}</span>
          {!isPending && (
            <span className="inv-cleared-text">Payment Cleared</span>
          )}
        </div>
      </div>

      {/* ── Column 2: Financial & Actions ─────────────── */}
      <div className="inv-col-finance">
        <div className="inv-finance-top">
          <div className="inv-net-header">
            <span className="inv-net-label">MONTHLY INVOICE TOTAL</span>
            <span className="inv-net-rate-tag">
              <strong>All Inclusive</strong>
            </span>
          </div>

          <div className="inv-net-amount">{statement.netTotalFormatted}</div>
          {Boolean(statement.creditNoteTotal) && <div>Credit notes ₹{statement.creditNoteTotal?.toLocaleString('en-IN')}</div>}
          {Boolean(statement.refundTotal) && <div>Bank refunds ₹{statement.refundTotal?.toLocaleString('en-IN')}</div>}

          {/* Itemized 3-Column Breakdown */}
          <div className="inv-breakdown-box">
            <div className="inv-breakdown-col">
              <span className="inv-breakdown-label">Agreed Fares</span>
              <span className="inv-breakdown-val">₹{statement.breakdown.baseFare.toLocaleString('en-IN')}.00</span>
            </div>
            <div className="inv-breakdown-col">
              <span className="inv-breakdown-label">Driver Expenses</span>
              <span className="inv-breakdown-val text-amber-700">₹{statement.breakdown.tollsParking.toLocaleString('en-IN')}.00</span>
            </div>
            <div className="inv-breakdown-col">
              <span className="inv-breakdown-label">Monthly Total</span>
              <span className="inv-breakdown-val font-bold text-purple-950">₹{statement.breakdown.totalMonthlyAmount.toLocaleString('en-IN')}.00</span>
            </div>
          </div>
        </div>

        <div>
          <div className="inv-card-actions">
            <button
              type="button"
              className="inv-btn-download-tax"
              onClick={() => onDownloadTaxInvoice(statement)}
            >
              <Download size={13} />
              <span>Download Tax Invoice</span>
            </button>

            <button
              type="button"
              className="inv-btn-view-trips"
              onClick={() => onViewTrips(statement)}
            >
              <FileText size={13} />
              <span>View {statement.reconciledTripsCount} Trips</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
