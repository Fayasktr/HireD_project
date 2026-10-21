import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

export interface PaginationProps {
  /** Current active page (1-based index) */
  currentPage: number;
  /** Total number of pages */
  totalPages: number;
  /** Callback fired when page changes */
  onPageChange: (page: number) => void;
  /** Total count of items across all pages */
  totalItems?: number;
  /** Number of items displayed per page */
  pageSize?: number;
  /** Optional callback when page size is changed by user */
  onPageSizeChange?: (pageSize: number) => void;
  /** Available page size options */
  pageSizeOptions?: number[];
  /** Whether to show page size selector (auto-enabled if onPageSizeChange provided) */
  showPageSizeSelector?: boolean;
  /** Whether to display "Showing X-Y of Z items" */
  showItemCount?: boolean;
  /** Whether to show quick First & Last page buttons */
  showFirstLast?: boolean;
  /** Label for item entity (e.g. "vehicles", "trips", "items") */
  itemLabel?: string;
  /** Number of page buttons shown on either side of current page */
  siblingCount?: number;
  /** Additional custom class */
  className?: string;
  /** Disable all interactive pagination controls */
  disabled?: boolean;
}

/**
 * Generates an accessible, smart page number sequence with ellipsis.
 */
const generatePaginationRange = (
  currentPage: number,
  totalPages: number,
  siblingCount: number = 1
): (number | 'ellipsis')[] => {
  const totalNumbers = siblingCount * 2 + 5;

  if (totalPages <= totalNumbers) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
  const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);

  const shouldShowLeftEllipsis = leftSiblingIndex > 2;
  const shouldShowRightEllipsis = rightSiblingIndex < totalPages - 1;

  if (!shouldShowLeftEllipsis && shouldShowRightEllipsis) {
    const leftItemCount = 3 + 2 * siblingCount;
    const leftRange = Array.from({ length: leftItemCount }, (_, i) => i + 1);
    return [...leftRange, 'ellipsis', totalPages];
  }

  if (shouldShowLeftEllipsis && !shouldShowRightEllipsis) {
    const rightItemCount = 3 + 2 * siblingCount;
    const rightRange = Array.from(
      { length: rightItemCount },
      (_, i) => totalPages - rightItemCount + 1 + i
    );
    return [1, 'ellipsis', ...rightRange];
  }

  if (shouldShowLeftEllipsis && shouldShowRightEllipsis) {
    const middleRange = Array.from(
      { length: rightSiblingIndex - leftSiblingIndex + 1 },
      (_, i) => leftSiblingIndex + i
    );
    return [1, 'ellipsis', ...middleRange, 'ellipsis', totalPages];
  }

  return Array.from({ length: totalPages }, (_, i) => i + 1);
};

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [6, 12, 24, 48],
  showPageSizeSelector = Boolean(onPageSizeChange),
  showItemCount = true,
  showFirstLast = false,
  itemLabel = 'items',
  siblingCount = 1,
  className = '',
  disabled = false,
}) => {
  // If there's 0 or 1 page and no total item count to report, still render cleanly if totalItems > 0
  const effectiveTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), effectiveTotalPages);

  const range = generatePaginationRange(safeCurrentPage, effectiveTotalPages, siblingCount);

  // Compute item range text
  const startItem = totalItems && pageSize ? (safeCurrentPage - 1) * pageSize + 1 : 0;
  const endItem = totalItems && pageSize ? Math.min(safeCurrentPage * pageSize, totalItems) : 0;

  const handlePageClick = (page: number) => {
    if (disabled || page === safeCurrentPage || page < 1 || page > effectiveTotalPages) return;
    onPageChange(page);
  };

  return (
    <nav
      className={`pagination-container ${className}`}
      aria-label="Pagination Navigation"
    >
      {/* 1. Item Count & Page Size Selector */}
      <div className="pagination-info">
        {showItemCount && totalItems !== undefined && totalItems > 0 ? (
          <span>
            Showing <strong className="text-slate-900 font-semibold">{startItem}–{endItem}</strong> of{' '}
            <strong className="text-slate-900 font-semibold">{totalItems}</strong> {itemLabel}
          </span>
        ) : showItemCount ? (
          <span>
            Page <strong className="text-slate-900 font-semibold">{safeCurrentPage}</strong> of{' '}
            <strong className="text-slate-900 font-semibold">{effectiveTotalPages}</strong>
          </span>
        ) : null}

        {showPageSizeSelector && onPageSizeChange && (
          <div className="inline-flex items-center gap-1.5 ml-2 pl-2 border-l border-slate-200">
            <span className="text-[11px] text-slate-500">Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                const newSize = Number(e.target.value);
                onPageSizeChange(newSize);
              }}
              disabled={disabled}
              className="pagination-page-size-select"
              aria-label="Items per page"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 2. Numeric Buttons & Direction Arrows */}
      <div className="pagination-controls" role="group" aria-label="Pagination buttons">
        {/* First Page Button */}
        {showFirstLast && (
          <button
            type="button"
            onClick={() => handlePageClick(1)}
            disabled={disabled || safeCurrentPage <= 1}
            className="pagination-btn"
            title="First page"
            aria-label="Go to first page"
          >
            <ChevronsLeft size={14} />
          </button>
        )}

        {/* Previous Page Button */}
        <button
          type="button"
          onClick={() => handlePageClick(safeCurrentPage - 1)}
          disabled={disabled || safeCurrentPage <= 1}
          className="pagination-btn"
          title="Previous page"
          aria-label="Go to previous page"
        >
          <ChevronLeft size={14} />
        </button>

        {/* Page Number Buttons / Ellipses */}
        {range.map((item, index) => {
          if (item === 'ellipsis') {
            return (
              <span key={`ellipsis-${index}`} className="pagination-ellipsis" aria-hidden="true">
                •••
              </span>
            );
          }

          const isCurrent = item === safeCurrentPage;
          return (
            <button
              key={item}
              type="button"
              onClick={() => handlePageClick(item)}
              disabled={disabled}
              className={`pagination-btn ${isCurrent ? 'active' : ''}`}
              aria-label={`Go to page ${item}`}
              aria-current={isCurrent ? 'page' : undefined}
            >
              {item}
            </button>
          );
        })}

        {/* Next Page Button */}
        <button
          type="button"
          onClick={() => handlePageClick(safeCurrentPage + 1)}
          disabled={disabled || safeCurrentPage >= effectiveTotalPages}
          className="pagination-btn"
          title="Next page"
          aria-label="Go to next page"
        >
          <ChevronRight size={14} />
        </button>

        {/* Last Page Button */}
        {showFirstLast && (
          <button
            type="button"
            onClick={() => handlePageClick(effectiveTotalPages)}
            disabled={disabled || safeCurrentPage >= effectiveTotalPages}
            className="pagination-btn"
            title="Last page"
            aria-label="Go to last page"
          >
            <ChevronsRight size={14} />
          </button>
        )}
      </div>
    </nav>
  );
};

export default Pagination;
