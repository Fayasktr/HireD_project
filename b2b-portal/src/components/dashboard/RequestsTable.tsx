import React, { useState } from 'react';
import {
  FileText,
  ArrowRight,
  Clock,
  MapPin,
  AlertCircle,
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

  return (
    <section id="requests-section" className="surface-card" aria-label="Recent Transportation Requests">
      {/* Header */}
      <div className="surface-card-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <FileText size={18} />
          </div>
          <h2 className="surface-card-title">
            Recent Transportation Requests
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200/60">
              Active Queue
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAllRequests}
          className="text-xs font-bold text-[#3B50F0] hover:text-[#2F42DE] flex items-center gap-1 transition"
        >
          <span>View All Requests (14)</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="dashboard-table">
          <thead>
            <tr>
              <th className="w-28 whitespace-nowrap">Request Code</th>
              <th className="w-36 whitespace-nowrap">Scheduled Pickup</th>
              <th className="min-w-[150px] whitespace-nowrap">Passenger / Group</th>
              <th className="min-w-[180px]">Route</th>
              <th className="w-32 text-center whitespace-nowrap">Status</th>
              <th className="w-32 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredRequests.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  No matching transportation requests found for "{searchQuery}".
                </td>
              </tr>
            ) : (
              filteredRequests.map((req) => (
                <tr key={req.code}>
                  {/* Code */}
                  <td className="font-mono font-bold text-slate-900 whitespace-nowrap">
                    {req.code}
                  </td>

                  {/* Scheduled Pickup */}
                  <td className="whitespace-nowrap">
                    <p className="font-bold text-slate-800">{req.pickupTime}</p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <Clock size={11} className="text-slate-400" />
                      <span>{req.timeRemaining}</span>
                    </p>
                  </td>

                  {/* Passenger / Group */}
                  <td className="whitespace-nowrap">
                    <p className="font-bold text-slate-900">{req.passengerName}</p>
                    <p className="text-[11px] text-slate-500">{req.passengerRole}</p>
                  </td>

                  {/* Route */}
                  <td className="font-medium text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <MapPin size={13} className="text-[#3B50F0] shrink-0" />
                      <span>{req.route}</span>
                    </span>
                  </td>

                  {/* Status Badge */}
                  <td className="text-center whitespace-nowrap">
                    {req.status === 'Submitted' && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                        Submitted
                      </span>
                    )}
                    {req.status === 'Processing' && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80">
                        Processing
                      </span>
                    )}
                    {req.status === 'Confirmed' && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                        Confirmed
                      </span>
                    )}
                    {req.status === 'Cancelled' && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                        Cancelled
                      </span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails(req)}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shadow-2xs transition"
                      >
                        Details
                      </button>

                      {req.canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelModalItem(req)}
                          className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
              Are you sure you want to cancel transportation request <strong>{cancelModalItem.code}</strong> for {cancelModalItem.passengerName}?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCancelModalItem(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Keep Request
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="flex-1 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition shadow-xs"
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
