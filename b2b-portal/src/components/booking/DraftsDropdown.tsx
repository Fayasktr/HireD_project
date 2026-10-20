import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Trash2,
  Calendar,
  Clock,
  Car,
  ChevronDown,
  X,
  RotateCcw,
  Sparkles,
  Bookmark,
} from 'lucide-react';
import type { TripRequestData } from '../../services/tripRequestService';
import type { CompanyVehicle } from '../dashboard/fleetTypes';

export interface DraftsDropdownProps {
  drafts: TripRequestData[];
  isLoading?: boolean;
  onSelectDraft: (draft: TripRequestData) => void;
  onDeleteDraft: (id: string, e: React.MouseEvent) => void;
  onRefresh?: () => void;
  vehicles?: CompanyVehicle[];
  activeDraftId?: string | null;
  variant?: 'topbar' | 'section';
}

/**
 * Format scheduledAt ISO string or date/time to human readable format
 */
function formatDraftSchedule(scheduledAt?: string): { date: string; time: string } {
  if (!scheduledAt) return { date: '', time: '' };

  try {
    const d = new Date(scheduledAt);
    if (isNaN(d.getTime())) return { date: '', time: '' };

    const formattedDate = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);

    const formattedTime = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);

    return { date: formattedDate, time: formattedTime };
  } catch {
    return { date: '', time: '' };
  }
}

export const DraftsDropdown: React.FC<DraftsDropdownProps> = ({
  drafts,
  isLoading = false,
  onSelectDraft,
  onDeleteDraft,
  onRefresh,
  vehicles = [],
  activeDraftId,
  variant = 'section',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const draftCount = drafts.length;

  return (
    <div className="relative inline-block" ref={containerRef}>
      {/* Trigger Button: Changed to 'Saved Drafts' to avoid verb ambiguity */}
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
          <span className="drafts-count-badge">{draftCount}</span>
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
            <span className="drafts-btn-counter">{draftCount}</span>
          </div>
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-amber-600' : ''
            }`}
          />
        </button>
      )}

      {/* Popover Dropdown (Notification Style) - Always right-aligned to stay strictly inside the section card */}
      {isOpen && (
        <div
          className="drafts-dropdown-popover origin-top-right right-0 left-auto"
          role="dialog"
          aria-label="Saved Draft Orders"
        >
          {/* Popover Header */}
          <div className="drafts-dropdown-header">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${draftCount > 0 ? 'bg-amber-500 animate-pulse' : 'bg-slate-300'}`} />
              <span className="drafts-dropdown-title">Saved Draft Orders</span>
              <span className="drafts-dropdown-badge">
                {draftCount} {draftCount === 1 ? 'Saved' : 'Saved'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                  title="Refresh drafts"
                >
                  <RotateCcw size={13} className={isLoading ? 'animate-spin' : ''} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Subtitle / Hint - Only shown when drafts actually exist to click */}
          {draftCount > 0 && (
            <div className="px-3 py-1.5 bg-amber-50/70 border-b border-amber-100/80 flex items-center gap-1.5 text-[11px] text-amber-800">
              <Sparkles size={12} className="shrink-0 text-amber-600" />
              <span>Click any draft to load and restore form fields.</span>
            </div>
          )}

          {/* Drafts List or Redesigned Empty State */}
          <div className="drafts-list-container">
            {isLoading ? (
              <div className="p-6 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <RotateCcw size={18} className="animate-spin text-amber-500" />
                <span>Loading your drafts...</span>
              </div>
            ) : drafts.length === 0 ? (
              <div className="drafts-empty-state-wrapper">
                <div className="drafts-empty-icon-circle">
                  <FileText size={22} className="text-amber-600" strokeWidth={1.8} />
                </div>
                <p className="drafts-empty-title">No Saved Drafts Yet</p>
                <p className="drafts-empty-desc">
                  You don't have any saved driver order drafts.
                </p>
                <div className="drafts-empty-hint-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 mb-1">
                    <Bookmark size={12} className="text-amber-600 shrink-0" />
                    <span>How to Save a Draft:</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Fill in all the required form fields (pickup, drop, reporting date, reporting time, and vehicle) and click <strong className="text-slate-700">"Save as Draft Template"</strong> in the order summary sidebar.
                  </p>
                </div>
              </div>
            ) : (
              drafts.map((draft) => {
                const isSelected = activeDraftId === draft.id;
                const schedule = formatDraftSchedule(draft.scheduledAt);
                const vehicleMatch = draft.vehicleId
                  ? vehicles.find((v) => v.id === draft.vehicleId)
                  : null;

                const vehicleLabel = vehicleMatch
                  ? `${vehicleMatch.makeAndModel} (${vehicleMatch.registrationNumber})`
                  : draft.vehicleType || null;

                return (
                  <div
                    key={draft.id}
                    onClick={() => {
                      onSelectDraft(draft);
                      setIsOpen(false);
                    }}
                    className={`draft-item-card group ${
                      isSelected ? 'draft-item-selected' : ''
                    }`}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onSelectDraft(draft);
                        setIsOpen(false);
                      }
                    }}
                  >
                    {/* Top Row: Code Badge, Date/Time, & Delete Button */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="draft-code-badge">
                          {draft.code || `#${draft.id.slice(0, 7)}`}
                        </span>

                        {schedule.date ? (
                          <span className="draft-schedule-pill">
                            <Calendar size={11} className="shrink-0 text-slate-400" />
                            <span>{schedule.date}</span>
                            {schedule.time && (
                              <>
                                <span className="text-slate-300">•</span>
                                <Clock size={11} className="shrink-0 text-slate-400" />
                                <span>{schedule.time}</span>
                              </>
                            )}
                          </span>
                        ) : (
                          <span className="text-[10.5px] text-slate-400 italic">
                            Date pending
                          </span>
                        )}
                      </div>

                      {/* Delete Draft Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteDraft(draft.id, e);
                        }}
                        className="draft-delete-btn"
                        title="Delete this draft"
                        aria-label={`Delete draft ${draft.code || draft.id}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    {/* Middle: Route at a glance */}
                    <div className="draft-route-preview mt-2">
                      {/* Pickup */}
                      <div className="draft-route-row">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ring-2 ring-emerald-100" />
                        <span
                          className={`draft-address-text ${
                            !draft.pickupAddress ? 'text-slate-400 italic' : ''
                          }`}
                          title={draft.pickupAddress || 'Pickup address not specified'}
                        >
                          {draft.pickupAddress || 'Pickup location not specified'}
                        </span>
                      </div>

                      {/* Drop */}
                      <div className="draft-route-row mt-1">
                        <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 ring-2 ring-rose-100" />
                        <span
                          className={`draft-address-text ${
                            !draft.dropAddress ? 'text-slate-400 italic' : ''
                          }`}
                          title={draft.dropAddress || 'Drop address not specified'}
                        >
                          {draft.dropAddress || 'Drop location not specified'}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Metadata & Notes */}
                    <div className="draft-meta-footer mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[10.5px]">
                      <div className="flex items-center gap-2 min-w-0 text-slate-500">
                        {vehicleLabel ? (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate max-w-[140px]">
                            <Car size={11} className="shrink-0 text-indigo-500" />
                            <span className="truncate">{vehicleLabel}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">No vehicle</span>
                        )}

                        {draft.notes && (
                          <span
                            className="inline-flex items-center gap-1 text-slate-600 truncate max-w-[130px]"
                            title={draft.notes}
                          >
                            <span className="text-slate-300">•</span>
                            <span className="truncate">"{draft.notes}"</span>
                          </span>
                        )}
                      </div>

                      <span className="draft-restore-hint group-hover:text-amber-600 font-semibold shrink-0">
                        Click to restore →
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DraftsDropdown;
