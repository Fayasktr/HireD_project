import React, { useState } from 'react';
import {
  FileText,
  ArrowRight,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Calendar,
} from 'lucide-react';

export interface TransportRequest {
  code: string;
  pickupTime: string;
  timeRemaining: string;
  passengerName: string;
  passengerRole: string;
  route: string;
  status: 'Submitted' | 'Processing' | 'Confirmed' | 'Cancelled';
  canCancel?: boolean;
}

const INITIAL_REQUESTS: TransportRequest[] = [
  {
    code: '#REQ-302',
    pickupTime: 'Today, 16:30',
    timeRemaining: 'In 1 hr 20m',
    passengerName: 'Dr. Vikram Rao',
    passengerRole: 'Chief Architect - Solo Sedan',
    route: 'HQ Campus → Whitefield Tech Hub',
    status: 'Submitted',
    canCancel: true,
  },
  {
    code: '#REQ-301',
    pickupTime: 'Today, 18:00',
    timeRemaining: 'In 2 hrs 50m',
    passengerName: 'Engineering Team (5 Pax)',
    passengerRole: 'Airport Departure Transfer',
    route: 'Main Office → BLR Airport T1',
    status: 'Processing',
    canCancel: false,
  },
  {
    code: '#REQ-298',
    pickupTime: 'Tomorrow, 08:30',
    timeRemaining: 'Next Morning',
    passengerName: 'Marcus Vance',
    passengerRole: 'Board Member • Mercedes E-Class',
    route: 'The Oberoi → CBD Boardroom',
    status: 'Confirmed',
    canCancel: false,
  },
];

export interface RequestsTableProps {
  searchQuery?: string;
  onViewDetails: (request: TransportRequest) => void;
  onViewAllRequests: () => void;
}

export const RequestsTable: React.FC<RequestsTableProps> = ({
  searchQuery = '',
  onViewDetails,
  onViewAllRequests,
}) => {
  const [requests, setRequests] = useState<TransportRequest[]>(INITIAL_REQUESTS);
  const [cancelModalItem, setCancelModalItem] = useState<TransportRequest | null>(null);

  const filteredRequests = requests.filter((req) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      req.code.toLowerCase().includes(q) ||
      req.passengerName.toLowerCase().includes(q) ||
      req.route.toLowerCase().includes(q) ||
      req.status.toLowerCase().includes(q)
    );
  });

  const handleConfirmCancel = () => {
    if (cancelModalItem) {
      setRequests((prev) =>
        prev.map((r) =>
          r.code === cancelModalItem.code
            ? { ...r, status: 'Cancelled' as const, canCancel: false }
            : r
        )
      );
      setCancelModalItem(null);
    }
  };

  const getInitials = (name: string): string => {
    const clean = name.replace(/[^a-zA-Z\s]/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'TR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const parseRoute = (routeStr: string) => {
    const parts = routeStr.split(/→|->/);
    if (parts.length >= 2) {
      return {
        pickup: parts[0].trim(),
        drop: parts.slice(1).join('→').trim(),
      };
    }
    return {
      pickup: routeStr,
      drop: '',
    };
  };

  return (
    <section
      id="requests-section"
      className="surface-card"
      aria-label="Recent Transportation Requests"
    >
      {/* Header */}
      <div className="surface-card-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <FileText size={18} />
          </div>
          <h2 className="surface-card-title">
            Recent Transportation Requests
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200/60">
              Active Queue ({filteredRequests.length})
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAllRequests}
          className="text-xs font-bold text-[#3B50F0] hover:text-[#2F42DE] flex items-center gap-1 transition cursor-pointer"
        >
          <span>View All Requests (14)</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Cards Container */}
      {filteredRequests.length === 0 ? (
        <div className="py-12 text-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
          <FileText size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No matching requests found</p>
          <p className="text-xs text-slate-400 mt-0.5">
            No transportation requests match &quot;{searchQuery}&quot;
          </p>
        </div>
      ) : (
        <div className="recent-requests-cards-grid">
          {filteredRequests.map((req) => {
            const { pickup, drop } = parseRoute(req.route);

            return (
              <article
                key={req.code}
                className="recent-request-card"
                aria-label={`Transportation Request ${req.code}`}
              >
                {/* 1. Card Top Bar: Request Code, Status Badge, Countdown */}
                <div className="recent-request-card-header">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md border border-slate-200">
                      {req.code}
                    </span>

                    {/* Status Badge */}
                    {req.status === 'Submitted' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span>Submitted</span>
                      </span>
                    )}
                    {req.status === 'Processing' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                        <span>Processing</span>
                      </span>
                    )}
                    {req.status === 'Confirmed' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 size={12} className="text-emerald-600" />
                        <span>Confirmed</span>
                      </span>
                    )}
                    {req.status === 'Cancelled' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        <span>Cancelled</span>
                      </span>
                    )}
                  </div>

                  {/* Pickup countdown pill */}
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200/60">
                    <Clock size={11} className="text-slate-400" />
                    <span>{req.timeRemaining}</span>
                  </div>
                </div>

                {/* 2. Passenger / Group Details */}
                <div className="recent-request-passenger">
                  <div className="w-9 h-9 rounded-full bg-indigo-50 text-[#3B50F0] border border-indigo-100 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                    {getInitials(req.passengerName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {req.passengerName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {req.passengerRole}
                    </p>
                  </div>
                </div>

                {/* 3. Route Details */}
                <div className="recent-request-route">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="w-2 h-2 rounded-full bg-[#3B50F0] ring-3 ring-indigo-100 mt-1 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Pickup
                      </span>
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {pickup}
                      </p>
                    </div>
                  </div>

                  {drop && (
                    <>
                      <div className="route-connector-line ml-1 border-l-2 border-dashed border-slate-200 h-2.5 my-0.5" />
                      <div className="flex items-start gap-2 min-w-0">
                        <MapPin size={12} className="text-rose-500 mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            Destination
                          </span>
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {drop}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* 4. Scheduled Pickup Time Strip */}
                <div className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-200/50">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Calendar size={12} className="text-slate-400" />
                    <span>Scheduled:</span>
                    <strong className="text-slate-800">{req.pickupTime}</strong>
                  </span>
                </div>

                {/* 5. Footer Actions */}
                <div className="recent-request-card-footer">
                  <button
                    type="button"
                    onClick={() => onViewDetails(req)}
                    className="btn-request-details"
                  >
                    <span>View Details</span>
                    <ArrowRight size={13} />
                  </button>

                  {req.canCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelModalItem(req)}
                      className="btn-request-cancel"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancellation Confirmation Modal */}
      {cancelModalItem && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Cancel Request?</h3>
            <p className="text-xs text-slate-500 mb-4">
              Are you sure you want to cancel transportation request{' '}
              <strong>{cancelModalItem.code}</strong> for {cancelModalItem.passengerName}?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCancelModalItem(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                Keep Request
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="flex-1 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition shadow-xs cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default RequestsTable;
