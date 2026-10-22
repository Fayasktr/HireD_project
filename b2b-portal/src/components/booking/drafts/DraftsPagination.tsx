import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface DraftsPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit?: number;
  onPageChange: (newPage: number) => void;
  isLoading?: boolean;
}

/**
 * Pagination component for saved drafts list (limit 5).
 * Single Responsibility: Pagination navigation and range display for drafts.
 */
export const DraftsPagination: React.FC<DraftsPaginationProps> = ({
  page,
  totalPages,
  total,
  limit = 5,
  onPageChange,
  isLoading = false,
}) => {
  if (total <= 0) return null;

  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);
  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;

  return (
    <div className="drafts-pagination-footer">
      <span className="drafts-pagination-info">
        Showing <strong className="text-slate-700">{startItem}–{endItem}</strong> of{' '}
        <strong className="text-slate-700">{total}</strong>
      </span>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={isFirstPage || isLoading}
          className="drafts-pagination-btn"
          aria-label="Previous page of drafts"
        >
          <ChevronLeft size={12} /> Prev
        </button>

        <span className="drafts-pagination-counter">
          {page}/{totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={isLastPage || isLoading}
          className="drafts-pagination-btn"
          aria-label="Next page of drafts"
        >
          Next <ChevronRight size={12} />
        </button>
      </div>
    </div>
  );
};
