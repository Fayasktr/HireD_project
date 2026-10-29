import React, { useState } from 'react';
import { Receipt, Download, ArrowRight, ShieldCheck, Check } from 'lucide-react';

export const BillingSummaryCard: React.FC = () => {
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleDownload = () => {
    setDownloading(true);
    setTimeout(() => {
      setDownloading(false);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    }, 1000);
  };

  return (
    <div id="billing-section" className="surface-card p-5" aria-label="Billing and Statements Summary">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Receipt size={14} />
          </div>
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            Billing &amp; Statements
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
          AUG 2026
        </span>
      </div>

      <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
        August 2026 Statement
      </p>

      {/* Big Billing Amount */}
      <p className="text-2xl font-black text-slate-900 mt-1 mb-0.5">
        ₹1,28,400.00
      </p>

      <p className="text-[11px] text-slate-500 mb-3">
        42 Completed Trips &bull; Zero SLA Penalties
      </p>

      {/* Two-Person Audit Badge */}
      <div className="mb-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200/70 text-emerald-800 rounded-lg text-[10.5px] font-bold">
        <ShieldCheck size={12} className="text-emerald-600" />
        <span>Two-Person Administrative Audit Verified</span>
      </div>

      {/* Bottom Actions */}
      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition"
        >
          {downloadSuccess ? (
            <>
              <Check size={13} className="text-emerald-600" />
              <span className="text-emerald-700">PDF Saved</span>
            </>
          ) : (
            <>
              <Download size={13} className={downloading ? 'animate-bounce' : ''} />
              <span>{downloading ? 'Preparing PDF...' : 'Download PDF'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => alert('Opening complete enterprise billing ledger and statements.')}
          className="text-xs font-medium text-slate-500 hover:text-slate-800 flex items-center gap-0.5 transition"
        >
          <span>View Billing History</span>
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
};

export default BillingSummaryCard;
