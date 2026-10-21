import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { TripRequestData } from '../../../services/tripRequestService';

export interface DraftDeleteConfirmModalProps {
  isOpen: boolean;
  draft: TripRequestData | null;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation modal for deleting a saved draft.
 * Single Responsibility (SRP): Confirms user intent before permanent draft deletion.
 */
export const DraftDeleteConfirmModal: React.FC<DraftDeleteConfirmModalProps> = ({
  isOpen,
  draft,
  isDeleting,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !draft) return null;

  const draftCode = draft.code || `#${draft.id.slice(0, 8)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-draft-title"
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 relative animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onCancel}
          disabled={isDeleting}
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-1 rounded-md transition"
          aria-label="Close dialog"
        >
          <X size={16} />
        </button>

        {/* Modal Header Icon & Title */}
        <div className="flex items-start gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={20} />
          </div>

          <div className="min-w-0 pr-4">
            <h3 id="delete-draft-title" className="text-sm font-bold text-slate-900 m-0">
              Delete Saved Draft?
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Draft <strong className="font-mono text-slate-700">{draftCode}</strong> will be permanently removed.
            </p>
          </div>
        </div>

        {/* Draft Summary Details */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 mb-4 text-xs text-slate-600 space-y-1">
          {draft.pickupAddress && (
            <div className="truncate">
              <span className="font-semibold text-slate-500 mr-1">Pickup:</span>
              <span>{draft.pickupAddress}</span>
            </div>
          )}
          {draft.dropAddress && (
            <div className="truncate">
              <span className="font-semibold text-slate-500 mr-1">Drop:</span>
              <span>{draft.dropAddress}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition disabled:opacity-60 shadow-sm"
          >
            <Trash2 size={13} className={isDeleting ? 'animate-pulse' : ''} />
            {isDeleting ? 'Deleting...' : 'Delete Draft'}
          </button>
        </div>
      </div>
    </div>
  );
};
