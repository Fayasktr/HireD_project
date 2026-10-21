import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  ChevronDown,
  X,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { TripRequestData } from '../../services/tripRequestService';
import type { CompanyVehicle } from '../dashboard/fleetTypes';
import {
  DraftItemCard,
  DraftDeleteConfirmModal,
  DraftsPagination,
  DraftsEmptyState,
  useDrafts,
} from './drafts';

export interface DraftsDropdownProps {
  onSelectDraft: (draft: TripRequestData) => void;
  onEditDraft?: (draft: TripRequestData) => void;
  onDeleteDraft?: (id: string, e?: React.MouseEvent) => void;
  onRefresh?: () => void;
  vehicles?: CompanyVehicle[];
  activeDraftId?: string | null;
  variant?: 'topbar' | 'section';
  // Optional external overrides
  drafts?: TripRequestData[];
  totalDrafts?: number;
  isLoading?: boolean;
}

/**
 * DraftsDropdown orchestrates the saved drafts trigger badge and popover dialog.
 * Follows SOLID Principles:
 * - Single Responsibility (SRP): Orchestration of trigger button, popover lifecycle, and composing subcomponents.
 * - Open/Closed (OCP): Extensible via props, subcomponents can be swapped or customized.
 * - Liskov Substitution (LSP) & Interface Segregation (ISP): Focused, segregated prop interface.
 * - Dependency Inversion (DIP): Depends on the useDrafts abstraction and tripRequestService API contract.
 */
export const DraftsDropdown: React.FC<DraftsDropdownProps> = ({
  onSelectDraft,
  onEditDraft,
  onDeleteDraft,
  onRefresh,
  vehicles = [],
  activeDraftId,
  variant = 'section',
  drafts: externalDrafts,
  totalDrafts: externalTotalDrafts,
  isLoading: externalIsLoading,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Drafts state, pagination (limit: 5), deletion & editing via custom hook
  const {
    page,
    setPage,
    limit,
    drafts: hookDrafts,
    total: hookTotal,
    totalPages,
    isLoading: isHookLoading,
    isFetching,
    refetch,
    draftToDelete,
    setDraftToDelete,
    isDeleting,
    confirmDelete,
    handleEditDraft,
  } = useDrafts({
    limit: 5,
    onEditSuccess: (draft) => {
      onSelectDraft(draft);
      onEditDraft?.(draft);
      setIsOpen(false);
    },
    onDeleteSuccess: (deletedId) => {
      onDeleteDraft?.(deletedId);
    },
  });

  // Support external overrides or fall back to hook state
  const drafts = externalDrafts ?? hookDrafts;
  const total = externalTotalDrafts ?? hookTotal;
  const isLoading = externalIsLoading ?? isHookLoading;

  // Click-outside listener to dismiss popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleRefreshClick = () => {
    refetch();
    onRefresh?.();
  };

  return (
    <div className="relative inline-block" ref={containerRef}>
      {/* Trigger Button: Displays total number of saved drafts initially */}
      {variant === 'topbar' ? (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`drafts-topbar-btn ${isOpen ? 'active' : ''}`}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          title="View your saved draft driver orders"
        >
          <FileText size={16} className="text-amber-600 shrink-0" />
          <span className="hidden sm:inline font-semibold">Saved Drafts</span>
          <span className="drafts-count-badge" aria-label={`${total} saved drafts`}>
            {total}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`drafts-section-btn ${isOpen ? 'active' : ''}`}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          title="View and restore your saved draft orders"
        >
          <div className="flex items-center gap-2">
            <span className="drafts-btn-icon-box">
              <FileText size={14} className="text-amber-700" />
            </span>
            <span className="drafts-btn-label">Saved Drafts</span>
            <span className="drafts-btn-counter" aria-label={`${total} saved drafts`}>
              {total}
            </span>
          </div>
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-amber-600' : ''
            }`}
          />
        </button>
      )}

      {/* Popover Dropdown (Notification Style) */}
      {isOpen && (
        <div
          className="drafts-dropdown-popover origin-top-right right-0 left-auto"
          role="dialog"
          aria-label="Saved Draft Orders"
        >
          {/* Popover Header */}
          <div className="drafts-dropdown-header">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  total > 0 ? 'bg-amber-500 animate-pulse' : 'bg-slate-300'
                }`}
              />
              <span className="drafts-dropdown-title">Saved Draft Orders</span>
              <span className="drafts-dropdown-badge">
                {total} {total === 1 ? 'Saved' : 'Saved'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleRefreshClick}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                title="Refresh drafts"
                aria-label="Refresh drafts"
              >
                <RotateCcw
                  size={13}
                  className={isLoading || isFetching ? 'animate-spin' : ''}
                />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                title="Close"
                aria-label="Close saved drafts"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Subtitle / Hint - Only shown when drafts actually exist to click */}
          {total > 0 && (
            <div className="drafts-hint-banner">
              <Sparkles size={13} className="shrink-0 text-amber-600" />
              <span>Click "Edit" on any draft to load it into your booking form.</span>
            </div>
          )}

          {/* Drafts List or Empty State */}
          <div className="drafts-list-container">
            {isLoading && drafts.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <RotateCcw size={18} className="animate-spin text-amber-500" />
                <span>Loading your drafts...</span>
              </div>
            ) : drafts.length === 0 ? (
              <DraftsEmptyState />
            ) : (
              <div className="divide-y divide-slate-100">
                {drafts.map((draft) => (
                  <DraftItemCard
                    key={draft.id}
                    draft={draft}
                    isSelected={activeDraftId === draft.id}
                    vehicles={vehicles}
                    onEdit={handleEditDraft}
                    onDelete={(item) => setDraftToDelete(item)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Pagination Controls with limit 5 */}
          {total > 0 && (
            <DraftsPagination
              page={page}
              totalPages={totalPages}
              total={total}
              limit={limit}
              onPageChange={setPage}
              isLoading={isFetching}
            />
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DraftDeleteConfirmModal
        isOpen={Boolean(draftToDelete)}
        draft={draftToDelete}
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDraftToDelete(null)}
      />
    </div>
  );
};

export default DraftsDropdown;
