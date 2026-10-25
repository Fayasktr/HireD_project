import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X } from 'lucide-react';

export interface SignOutConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
  companyName?: string;
  userRole?: string;
  userEmail?: string;
}

export const SignOutConfirmationModal: React.FC<SignOutConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen || isLoading) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="signout-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-modal-title"
      onClick={(e) => {
        if (!isLoading && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="signout-modal-dialog">
        <div className="signout-modal-content">
          {/* Top Row: Icon + Close Button */}
          <div className="signout-top-row">
            <div className="signout-header-icon">
              <LogOut size={20} strokeWidth={2.2} />
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="fleet-modal-close-btn"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Heading & Question */}
          <h2 id="signout-modal-title" className="signout-title">
            Sign Out
          </h2>
          <p className="signout-desc">
            Are you sure you want to end your session? You will need to sign in again to access the operations hub and fleet dispatch.
          </p>

          {/* Quick Action Buttons */}
          <div className="signout-actions-row">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="signout-btn-cancel"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className="signout-btn-confirm"
            >
              <LogOut size={14} className={isLoading ? 'animate-spin' : ''} />
              <span>{isLoading ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SignOutConfirmationModal;
