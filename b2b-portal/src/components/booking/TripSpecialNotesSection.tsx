import React from 'react';
import { FileText, Sparkles } from 'lucide-react';

export interface TripSpecialNotesSectionProps {
  notes: string;
  onNotesChange: (val: string) => void;
  error?: string;
}

const POPULAR_NOTE_PRESETS = [
  'VIP Executive Protocol',
  'Luggage Assistance Needed',
  'Airport Terminal Gate Pickup',
  'Quiet / Silent Ride Preferred',
  'Driver Should Speak English',
  'Call Upon Arrival',
];

export const TripSpecialNotesSection: React.FC<TripSpecialNotesSectionProps> = ({
  notes,
  onNotesChange,
  error,
}) => {
  const handleAddPreset = (preset: string) => {
    if (!notes.trim()) {
      onNotesChange(preset);
    } else if (!notes.includes(preset)) {
      onNotesChange(`${notes.trim()}, ${preset}`);
    }
  };

  return (
    <section className="booking-section-card" aria-labelledby="section-trip-notes-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-trip-notes-title" className="booking-section-title">
            2. Special Notes &amp; Trip Instructions
          </h2>
          <p className="booking-section-hint mt-2">
            Add special instructions, gate numbers, passenger preferences, or route requirements for the driver.
          </p>
        </div>
      </div>

      <div className="booking-section-body">
        <div className="form-field-group">
          <div className="form-field-header">
            <div className="flex items-center gap-2">
              <label htmlFor="special-trip-notes-input" className="form-field-label">
                <span>SPECIAL INSTRUCTIONS / DRIVER NOTES</span>
              </label>
              <span className="text-[11px] font-medium text-slate-400 px-1.5 py-0.5 rounded bg-slate-100">Optional</span>
            </div>
            <span className="text-[11.5px] font-medium text-slate-400">
              {notes.length} / 500 characters
            </span>
          </div>

          <div className={`trip-notes-textarea-container ${error ? 'has-error' : ''}`}>
            <div className="pt-3 pl-3.5 self-start text-slate-400">
              <FileText size={16} />
            </div>
            <textarea
              id="special-trip-notes-input"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value.slice(0, 500))}
              placeholder="e.g., Please enter via Gate 3 VIP porch, passenger has 2 large luggage bags, driver should coordinate in English/Hindi, maintain cabin temp at 22°C..."
              rows={4}
              className="trip-notes-textarea"
            />
          </div>

          {error ? (
            <p className="field-error-message mt-2">
              <span>{error}</span>
            </p>
          ) : (
            <p className="text-[11.5px] text-slate-400 mt-2">
              Optional field. If entered, must contain at least 2 characters (empty spaces only are not allowed).
            </p>
          )}
        </div>

        {/* Quick Suggestion Chips */}
        <div className="trip-notes-presets-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-2.5">
            <Sparkles size={13} className="text-amber-500" />
            <span>Quick Preferences:</span>
          </div>
          <div className="flex items-center flex-wrap gap-2.5">
            {POPULAR_NOTE_PRESETS.map((preset) => {
              const isAdded = notes.includes(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddPreset(preset)}
                  className={`trip-notes-preset-chip ${isAdded ? 'active' : ''}`}
                >
                  <span>+ {preset}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
