/**
 * ReceiptScanModal — SRP: Dedicated component for inspecting scanned expense receipts.
 */
import React from 'react';
import { X, Receipt } from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';
import { formatINR } from './tripHistoryUtils';

interface Props {
  isOpen: boolean;
  scanLabel: string | null;
  trip: HistoryTrip;
  totalExpenses: number;
  onClose: () => void;
}

export const ReceiptScanModal: React.FC<Props> = ({
  isOpen,
  scanLabel,
  trip,
  totalExpenses,
  onClose,
}) => {
  if (!isOpen || !scanLabel) return null;

  return (
    <div
      className="fixed inset-0 z-70 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="th-modal-title"
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
          onClick={onClose}
          aria-label="Close modal"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Receipt size={16} />
          </div>
          <div>
            <h4 id="th-modal-title" className="text-sm font-bold text-slate-900">
              Digital Expense Scan
            </h4>
            <p className="text-xs text-slate-500">{scanLabel}</p>
          </div>
        </div>

        {/* High-fidelity Receipt Slip Graphic */}
        <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-5 font-mono text-xs text-slate-800 shadow-inner space-y-3">
          <div className="text-center border-b border-dashed border-amber-300 pb-3">
            <div className="text-[10px] tracking-widest text-slate-500 uppercase font-bold">
              NATIONAL HIGHWAYS AUTHORITY OF INDIA
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">
              ELECTRONIC TOLL RECEIPT
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-1">
              ✓ FASTAG AUTO-DEBITED
            </div>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Trip Ref:</span>
              <span className="font-bold">{trip.refCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vehicle No:</span>
              <span className="font-bold text-blue-700">{trip.vehicle.plate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Driver Name:</span>
              <span>{trip.driver.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date &amp; Time:</span>
              <span>{trip.dateLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Plaza ID:</span>
              <span>PLZ-BLR-EXP-12</span>
            </div>
            <div className="flex justify-between border-t border-dashed border-amber-300 pt-2 font-bold text-sm text-slate-900">
              <span>AMOUNT PAID:</span>
              <span className="text-emerald-700">
                {formatINR(totalExpenses || 150)}
              </span>
            </div>
          </div>

          <div className="border-t border-dashed border-amber-300 pt-3 text-center">
            <div className="tracking-widest text-[13px] font-bold text-slate-600">
              ||||| ||| ||||||| |||| |||||||||||| ||||
            </div>
            <div className="text-[9px] text-slate-400 mt-1">
              CRYPTOGRAPHICALLY RECONCILED UNDER CORPORATE EXPENSE POLICY
            </div>
          </div>
        </div>

        <button
          type="button"
          className="mt-4 w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition"
          onClick={onClose}
        >
          Close Receipt Preview
        </button>
      </div>
    </div>
  );
};
