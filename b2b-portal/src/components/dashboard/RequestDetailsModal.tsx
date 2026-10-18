import React from 'react';
import { X, MapPin, Clock, ShieldCheck } from 'lucide-react';
import type { TransportRequest } from './RequestsTable';

export interface RequestDetailsModalProps {
  request: TransportRequest | null;
  onClose: () => void;
}

export const RequestDetailsModal: React.FC<RequestDetailsModalProps> = ({
  request,
  onClose,
}) => {
  if (!request) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-left">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-slate-900">{request.code}</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
              {request.status}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 text-xs mb-5">
          <div>
            <span className="text-slate-400 font-medium block">Passenger / Group:</span>
            <p className="font-bold text-slate-900 text-sm mt-0.5">{request.passengerName}</p>
            <p className="text-slate-500">{request.passengerRole}</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
            <div className="flex items-start gap-2">
              <Clock size={13} className="text-indigo-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">{request.pickupTime}</p>
                <p className="text-[11px] text-slate-500">{request.timeRemaining}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <MapPin size={13} className="text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">{request.route}</p>
                <p className="text-[11px] text-slate-500">Tier-1 Corporate Chauffeur Assigned</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>Compliant with Corporate SLA &amp; Safety Protocol</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition"
        >
          Close Details
        </button>
      </div>
    </div>
  );
};

export default RequestDetailsModal;
