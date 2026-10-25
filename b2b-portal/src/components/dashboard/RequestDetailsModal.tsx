import React from 'react';
import { X, MapPin, Clock, ShieldCheck, Car, ArrowRight } from 'lucide-react';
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
      aria-labelledby="request-details-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-left">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <span id="request-details-title" className="font-mono font-bold text-sm text-slate-900">
              {request.code}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#F3E8FA] text-[#6F2794]">
              {request.status}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 text-xs mb-5">
          <div className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
            <div className="w-8 h-8 rounded-lg bg-[#F3E8FA] text-[#6F2794] flex items-center justify-center shrink-0">
              <Car size={16} />
            </div>
            <div>
              <span className="text-slate-400 font-medium block text-[10px] uppercase tracking-wider">
                Requested Vehicle Category
              </span>
              <p className="font-bold text-slate-900 text-xs mt-0.5">{request.vehicleCategory}</p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-start gap-2">
              <Clock size={14} className="text-[#6F2794] mt-0.5 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">{request.pickupTime}</p>
                <p className="text-[11px] text-slate-500">{request.timeRemaining}</p>
              </div>
            </div>

            <div className="border-t border-slate-200/60 pt-2 space-y-1.5">
              <div className="flex items-start gap-2">
                <MapPin size={14} className="text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Pickup</span>
                  <p className="font-bold text-slate-800 text-xs">{request.pickupLocation}</p>
                </div>
              </div>
              <div className="flex items-center pl-1.5 py-0.5 text-slate-300">
                <ArrowRight size={12} className="rotate-90 text-slate-400" />
              </div>
              <div className="flex items-start gap-2">
                <MapPin size={14} className="text-indigo-600 mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Destination</span>
                  <p className="font-bold text-slate-800 text-xs">{request.dropLocation}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
            <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
            <span>Compliant with Corporate SLA &amp; Safety Protocol</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition cursor-pointer"
        >
          Close Details
        </button>
      </div>
    </div>
  );
};

export default RequestDetailsModal;
