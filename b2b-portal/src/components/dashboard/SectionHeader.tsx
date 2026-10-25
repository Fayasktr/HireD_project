import React from 'react';
import { ArrowRight } from 'lucide-react';

export interface SectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  count?: number;
  countLabel?: string;
  actionLabel?: string;
  onAction?: () => void;
  iconBgClass?: string;
  countBgClass?: string;
}

/**
 * SectionHeader — Shared header for all three dashboard sections.
 * Displays icon, title, count badge, and optional navigation action.
 * Follows SRP: purely presentational, no data fetching or navigation logic.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  icon,
  title,
  count,
  countLabel,
  actionLabel,
  onAction,
  iconBgClass = 'bg-violet-50 text-[#6F2794]',
  countBgClass,
}) => {
  return (
    <div className="section-header-bar">
      <div className="section-header-left">
        <div className={`section-header-icon ${iconBgClass}`}>
          {icon}
        </div>
        <div className="section-header-title-group">
          <h2 className="section-header-title">{title}</h2>
          {typeof count === 'number' && (
            <span className={`section-header-count ${countBgClass || ''}`}>
              {count} {countLabel || ''}
            </span>
          )}
        </div>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="section-header-action"
        >
          <span>{actionLabel}</span>
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
};
