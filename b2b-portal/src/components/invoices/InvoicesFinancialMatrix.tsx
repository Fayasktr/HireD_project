/**
 * InvoicesFinancialMatrix.tsx — Tabular matrix view of September invoice statements.
 * Royal violet brand styling with itemized fare & driver expenses.
 */
import React from 'react';
import { Download, FileText } from 'lucide-react';
import type { InvoiceStatement } from './invoicesTypes';

interface Props {
  statements: InvoiceStatement[];
  onDownloadTaxInvoice: (stm: InvoiceStatement) => void;
  onViewTrips: (stm: InvoiceStatement) => void;
}

export const InvoicesFinancialMatrix: React.FC<Props> = ({
  statements,
  onDownloadTaxInvoice,
  onViewTrips,
}) => {
  return (
    <div className="inv-matrix-card">
      <div className="overflow-x-auto">
        <table className="inv-matrix-table">
          <thead>
            <tr>
              <th>Statement Code</th>
              <th>Billing Batch</th>
              <th>Status</th>
              <th>Completed Trips</th>
              <th>Agreed Fares</th>
              <th>Driver Tolls</th>
              <th>Driver Parking</th>
              <th>Total Expenses</th>
              <th>Monthly Net Total</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {statements.length === 0 ? (
              <tr>
                <td colSpan={10} className="text-center py-12 text-slate-400 text-sm">
                  No invoice statements available.
                </td>
              </tr>
            ) : (
              statements.map((stm) => {
              const isPending = stm.status === 'PENDING_SETTLEMENT';
              return (
                <tr key={stm.id}>
                  <td>
                    <span className="font-mono font-bold text-purple-900">{stm.statementCode}</span>
                  </td>
                  <td>
                    <div className="font-bold text-slate-900">{stm.batchName}</div>
                  </td>
                  <td>
                    <span className={`inv-status-pill ${isPending ? 'pending' : 'settled'}`}>
                      <span className={`inv-status-dot ${isPending ? 'pending' : 'settled'}`} />
                      <span>{isPending ? 'Pending' : 'Settled'}</span>
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inv-matrix-trips-link"
                      onClick={() => onViewTrips(stm)}
                    >
                      {stm.reconciledTripsCount} Trips
                    </button>
                  </td>
                  <td className="font-semibold text-slate-800">
                    ₹{stm.breakdown.baseFare.toLocaleString('en-IN')}.00
                  </td>
                  <td className="text-slate-600">
                    ₹{stm.breakdown.tollTotal.toLocaleString('en-IN')}.00
                  </td>
                  <td className="text-slate-600">
                    ₹{stm.breakdown.parkingTotal.toLocaleString('en-IN')}.00
                  </td>
                  <td className="font-semibold text-amber-700">
                    ₹{stm.breakdown.tollsParking.toLocaleString('en-IN')}.00
                  </td>
                  <td>
                    <span className="font-bold text-purple-950 text-sm">{stm.netTotalFormatted}</span>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        className="inv-matrix-action-btn"
                        onClick={() => onDownloadTaxInvoice(stm)}
                        title="Download Tax Invoice"
                      >
                        <Download size={13} />
                      </button>
                      <button
                        type="button"
                        className="inv-matrix-action-btn primary"
                        onClick={() => onViewTrips(stm)}
                        title="View Reconciled Trips"
                      >
                        <FileText size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
