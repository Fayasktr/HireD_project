import React, { useState } from 'react';
import { Phone, Copy, Check } from 'lucide-react';

export interface DriverCallModalProps {
  driverData: { name: string; phone: string } | null;
  onClose: () => void;
}

export const DriverCallModal: React.FC<DriverCallModalProps> = ({
  driverData,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!driverData) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(driverData.phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 text-center">
        <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Phone size={22} />
        </div>

        <h3 className="text-base font-bold text-slate-900 mb-0.5">Contact Chauffeur</h3>
        <p className="text-xs text-slate-500 mb-3">{driverData.name}</p>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl mb-4 flex items-center justify-between">
          <span className="font-mono font-bold text-sm text-slate-800">{driverData.phone}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="text-xs font-semibold text-[#6F2794] hover:text-[#5B1F7A] flex items-center gap-1 cursor-pointer"
          >
            {copied ? (
              <>
                <Check size={12} className="text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy size={12} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`tel:${driverData.phone}`}
            className="flex-1 py-2.5 px-3 bg-[#6F2794] hover:bg-[#5B1F7A] text-white no-underline font-semibold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
          >
            <Phone size={14} />
            <span>Call Now</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DriverCallModal;
