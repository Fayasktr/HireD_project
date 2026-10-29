import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface SchedulePaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit?: number;
  onPageChange: (newPage: number) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * Encapsulated Pagination component for vehicle schedule trip requests.
 * Displays items range, limit indicator (5 per page), and Prev/Next page navigation.
 * Single Responsibility: Handling page navigation controls and pagination summary display.
 */
export const SchedulePagination: React.FC<SchedulePaginationProps> = ({
  page,
  totalPages,
  total,
  limit = 5,
  onPageChange,
  isLoading = false,
  className = '',
}) => {
  if (total <= 0) return null;

  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);
  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;

  return (
    <div
      className={`v-sched-pagination ${className}`}
      role="navigation"
      aria-label="Vehicle schedule pagination"
    >
      {/* Range summary & Limit indicator */}
      <div className="v-sched-pagination-info">
        <span>
          Showing <strong className="text-slate-800">{startItem}–{endItem}</strong> of{' '}
          <strong className="text-slate-800">{total}</strong> trips
        </span>
        <span className="v-sched-pagination-limit-tag" title={`Showing up to ${limit} trips per page`}>
          {limit} / page
        </span>
      </div>

      {/* Page navigation controls */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={isFirstPage || isLoading}
          aria-label="Previous page"
          className="v-sched-pagination-btn"
        >
          <ChevronLeft size={11} /> Prev
        </button>

        <span
          className="px-1 text-[11px] font-bold text-slate-700 font-mono"
          aria-current="page"
        >
          {page} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={isLastPage || isLoading}
          aria-label="Next page"
          className="v-sched-pagination-btn"
        >
          Next <ChevronRight size={11} />
        </button>
      </div>
    </div>
  );
};
