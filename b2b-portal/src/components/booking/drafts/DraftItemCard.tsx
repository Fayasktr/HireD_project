import React from 'react';
import { Calendar, Clock, Car, Trash2, Pencil } from 'lucide-react';
import type { TripRequestData } from '../../../services/tripRequestService';
import type { CompanyVehicle } from '../../dashboard/fleetTypes';

export interface DraftItemCardProps {
  draft: TripRequestData;
  isSelected: boolean;
  vehicles?: CompanyVehicle[];
  onEdit: (draft: TripRequestData) => void;
  onDelete: (draft: TripRequestData) => void;
  className?: string;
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

/**
 * Renders an individual draft card with explicit Edit and Delete action buttons.
 * Single Responsibility (SRP): Presentation of a single draft item and user interactions.
 */
export const DraftItemCard: React.FC<DraftItemCardProps> = ({
  draft,
  isSelected,
  vehicles = [],
  onEdit,
  onDelete,
  className = '',
}) => {
  const schedule = formatDraftSchedule(draft.scheduledAt);
  const vehicleMatch = draft.vehicleId
    ? vehicles.find((v) => v.id === draft.vehicleId)
    : null;

  const vehicleLabel = vehicleMatch
    ? `${vehicleMatch.makeAndModel} (${vehicleMatch.registrationNumber})`
    : draft.vehicleType || null;

  return (
    <div
      onClick={() => onEdit(draft)}
      className={`draft-item-card group ${
        isSelected ? 'draft-item-selected' : ''
      } ${className}`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onEdit(draft);
        }
      }}
    >
      {/* Top Row: Draft Code + Date/Time + Action Buttons (Edit & Delete) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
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
            <span className="text-[10px] text-slate-400 italic">
              Date pending
            </span>
          )}
        </div>

        {/* Explicit Action Buttons: Edit and Delete */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(draft);
            }}
            className="draft-edit-btn"
            title="Edit this draft and load into form"
            aria-label={`Edit draft ${draft.code || draft.id}`}
          >
            <Pencil size={11} />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(draft);
            }}
            className="draft-delete-btn"
            title="Delete this draft"
            aria-label={`Delete draft ${draft.code || draft.id}`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Middle: Route preview (Pickup & Drop) */}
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

      {/* Bottom Row: Vehicle & Notes summary */}
      <div className="draft-meta-footer mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[10.5px]">
        <div className="flex items-center gap-2 min-w-0 text-slate-500 flex-wrap">
          {vehicleLabel ? (
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate max-w-[200px]">
              <Car size={11} className="shrink-0 text-indigo-500" />
              <span className="truncate">{vehicleLabel}</span>
            </span>
          ) : (
            <span className="text-slate-400 italic">No vehicle selected</span>
          )}

          {draft.notes && (
            <span
              className="inline-flex items-center gap-1 text-slate-600 truncate max-w-[170px]"
              title={draft.notes}
            >
              <span className="text-slate-300">•</span>
              <span className="truncate italic">"{draft.notes}"</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
