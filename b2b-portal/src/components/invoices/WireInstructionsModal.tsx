/**
 * WireInstructionsModal — SRP: Modal displaying official corporate bank wire instructions.
 */
import React, { useState } from 'react';
import { X, Copy, Check, Building2, ShieldCheck, Download } from 'lucide-react';
import { BANK_WIRE_DETAILS } from './invoicesData';
import { toast } from '../../store/useToastStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  statementCode?: string;
  amount?: string;
}

export const WireInstructionsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  statementCode,
  amount,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyField = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    toast.success(`Copied ${key} to clipboard.`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadWireMemo = () => {
    const memo =
      `HireD Mobility Technologies Pvt Ltd - Wire Transfer Mandate\n` +
      `============================================================\n` +
      `Statement Ref: ${statementCode || '#STM-2026-09'}\n` +
      `Settlement Amount: ${amount || '₹1,28,400.00'}\n` +
      `Beneficiary: ${BANK_WIRE_DETAILS.beneficiaryName}\n` +
      `Bank: ${BANK_WIRE_DETAILS.bankName}\n` +
      `Branch: ${BANK_WIRE_DETAILS.branch}\n` +
      `Virtual Account No: ${BANK_WIRE_DETAILS.virtualAccountCode}\n` +
      `IFSC Code: ${BANK_WIRE_DETAILS.ifscCode}\n` +
      `Account Type: ${BANK_WIRE_DETAILS.accountType}\n` +
      `Support Email: ${BANK_WIRE_DETAILS.corporateSupportEmail}\n`;

    const blob = new Blob([memo], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `HireD_Wire_Transfer_Mandate_${statementCode || 'Statement'}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Downloaded wire mandate memo.');
  };

  return (
    <div className="inv-modal-backdrop" onClick={onClose}>
      <div className="inv-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="inv-modal-header">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Official Corporate Wire &amp; RTGS Instructions
              </h3>
              <p className="text-xs text-slate-500">
                Automated reconciliation via Virtual Account Number (VAN)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="inv-modal-body space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-800 leading-relaxed">
              Payments initiated to this virtual account are automatically co-indexed with{' '}
              <strong>{statementCode || '#STM-2026-09'}</strong> and auto-cleared within 15 minutes of NEFT/RTGS arrival.
            </div>
          </div>

          <div className="inv-wire-details-grid">
            {/* Beneficiary Name */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">Beneficiary Name</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val text-xs truncate">{BANK_WIRE_DETAILS.beneficiaryName}</span>
                <button
                  type="button"
                  onClick={() => copyField('Beneficiary Name', BANK_WIRE_DETAILS.beneficiaryName)}
                  className="p-1 text-slate-400 hover:text-blue-600"
                  title="Copy"
                >
                  {copiedKey === 'Beneficiary Name' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {/* Virtual Account Number */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">Virtual Account Code (VAN)</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val font-mono text-indigo-700">{BANK_WIRE_DETAILS.virtualAccountCode}</span>
                <button
                  type="button"
                  onClick={() => copyField('Virtual Account Code', BANK_WIRE_DETAILS.virtualAccountCode)}
                  className="p-1 text-slate-400 hover:text-blue-600"
                  title="Copy"
                >
                  {copiedKey === 'Virtual Account Code' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {/* Bank Name */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">Bank Name</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val text-xs">{BANK_WIRE_DETAILS.bankName}</span>
                <button
                  type="button"
                  onClick={() => copyField('Bank Name', BANK_WIRE_DETAILS.bankName)}
                  className="p-1 text-slate-400 hover:text-blue-600"
                  title="Copy"
                >
                  {copiedKey === 'Bank Name' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {/* IFSC Code */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">IFSC Code</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val font-mono text-indigo-700">{BANK_WIRE_DETAILS.ifscCode}</span>
                <button
                  type="button"
                  onClick={() => copyField('IFSC Code', BANK_WIRE_DETAILS.ifscCode)}
                  className="p-1 text-slate-400 hover:text-blue-600"
                  title="Copy"
                >
                  {copiedKey === 'IFSC Code' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {/* Account Type */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">Account Type</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val text-xs">{BANK_WIRE_DETAILS.accountType}</span>
              </div>
            </div>

            {/* Branch */}
            <div className="inv-wire-field">
              <span className="inv-wire-label">Branch</span>
              <div className="inv-wire-val-row">
                <span className="inv-wire-val text-xs truncate">{BANK_WIRE_DETAILS.branch}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="inv-modal-footer">
          <button
            type="button"
            className="inv-btn-export"
            onClick={handleDownloadWireMemo}
          >
            <Download size={13} />
            <span>Download Wire Mandate</span>
          </button>
          <button
            type="button"
            className="inv-btn-wire"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
