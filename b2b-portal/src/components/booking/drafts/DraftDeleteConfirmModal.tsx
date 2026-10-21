import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, X, Calendar, Clock, Car, Loader2 } from 'lucide-react';
import type { TripRequestData } from '../../../services/tripRequestService';

export interface DraftDeleteConfirmModalProps {
  isOpen: boolean;
  draft: TripRequestData | null;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Enterprise Confirmation Modal for deleting a saved draft.
 * - Rendered via React Portal directly into document.body to ensure it appears in front of all popovers (z-index: 99999).
 * - Implements strong visual hierarchy, spacing theory, accessible keyboard navigation (Esc), and clean preview details.
 */
export const DraftDeleteConfirmModal: React.FC<DraftDeleteConfirmModalProps> = ({
  isOpen,
  draft,
  isDeleting,
  onConfirm,
  onCancel,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onCancel]);

  if (!isOpen || !draft) return null;
  if (typeof document === 'undefined') return null;

  const draftCode = draft.code || `#${draft.id.slice(0, 8)}`;

  // Parse draft date & time formatted cleanly
  let formattedDate = '';
  let formattedTime = '';
  if (draft.scheduledAt) {
    try {
      const d = new Date(draft.scheduledAt);
      if (!isNaN(d.getTime())) {
        formattedDate = d.toLocaleDateString(undefined, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        formattedTime = d.toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
      }
    } catch {
      // Safe fallback
    }
  }

  const anyDraft = draft as unknown as Record<string, unknown>;
  if (!formattedDate && typeof anyDraft.date === 'string') {
    formattedDate = anyDraft.date;
  }
  if (!formattedTime && typeof anyDraft.time === 'string') {
    formattedTime = anyDraft.time;
  }

  return createPortal(
    <div
      className="draft-delete-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-delete-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        className="draft-delete-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Decorative Gradient Accent Bar */}
        <div className="draft-delete-modal-bar" />

        <div className="draft-delete-modal-body">
          {/* Header Row: Danger Icon + Close Button */}
          <div className="draft-delete-header-row">
            <div className="draft-delete-icon-box">
              <Trash2 size={22} strokeWidth={2.2} />
            </div>

            <button
              type="button"
              onClick={onCancel}
              disabled={isDeleting}
              className="draft-delete-close-btn"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Heading & Contextual Description */}
          <h2 id="draft-delete-dialog-title" className="draft-delete-title">
            Delete Saved Draft?
          </h2>
          <p className="draft-delete-desc">
            Are you sure you want to permanently delete draft{' '}
            <span className="draft-delete-code-badge">{draftCode}</span>? This action cannot be undone.
          </p>

          {/* Structured Draft Preview Card with Clear Visual Hierarchy */}
          <div className="draft-delete-preview-card">
            {/* Pickup Address */}
            <div className="draft-delete-preview-row">
              <span className="draft-delete-dot pickup" />
              <div className="min-w-0 flex-1">
                <div className="draft-delete-preview-label">Pickup Location</div>
                <div className="draft-delete-preview-value" title={draft.pickupAddress}>
                  {draft.pickupAddress || 'Not specified'}
                </div>
              </div>
            </div>

            {/* Drop Address */}
            <div className="draft-delete-preview-row">
              <span className="draft-delete-dot drop" />
              <div className="min-w-0 flex-1">
                <div className="draft-delete-preview-label">Drop Location</div>
                <div className="draft-delete-preview-value" title={draft.dropAddress}>
                  {draft.dropAddress || 'Not specified'}
                </div>
              </div>
            </div>

            {/* Meta Information Tags (Schedule, Vehicle) */}
            {(formattedDate || formattedTime || draft.vehicleType) && (
              <div className="draft-delete-preview-meta">
                {formattedDate && (
                  <span className="draft-delete-meta-pill">
                    <Calendar size={12} className="text-slate-400" />
                    <span>{formattedDate}</span>
                  </span>
                )}
                {formattedTime && (
                  <span className="draft-delete-meta-pill">
                    <Clock size={12} className="text-slate-400" />
                    <span>{formattedTime}</span>
                  </span>
                )}
                {draft.vehicleType && (
                  <span className="draft-delete-meta-pill">
                    <Car size={12} className="text-indigo-500" />
                    <span className="capitalize">{draft.vehicleType}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons Row */}
          <div className="draft-delete-actions">
            <button
              type="button"
              onClick={onCancel}
              disabled={isDeleting}
              className="draft-delete-btn-cancel"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="draft-delete-btn-confirm"
            >
              {isDeleting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Deleting Draft...</span>
                </>
              ) : (
                <>
                  <Trash2 size={15} />
                  <span>Delete Draft</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DraftDeleteConfirmModal;
