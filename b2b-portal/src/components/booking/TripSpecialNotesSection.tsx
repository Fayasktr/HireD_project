import React from 'react';
import { FileText, Sparkles } from 'lucide-react';

export interface TripSpecialNotesSectionProps {
  notes: string;
  onNotesChange: (val: string) => void;
  error?: string;
}

const MAX_NOTES_LENGTH = 500;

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
    if (notes.includes(preset)) return;
    const separator = notes.trim() ? ', ' : '';
    const newText = `${notes.trim()}${separator}${preset}`;
    if (newText.length > MAX_NOTES_LENGTH) {
      // Strictly prevent exceeding 500 characters
      return;
    }
    onNotesChange(newText);
  };

  return (
    <section className="booking-section-card" aria-labelledby="section-trip-notes-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-trip-notes-title" className="booking-section-title">
            2. Special Notes &amp; Trip Instructions
          </h2>
          <p className="booking-section-hint">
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
            <span
              className={`text-[11.5px] font-medium ${
                notes.length >= MAX_NOTES_LENGTH ? 'text-amber-600 font-semibold' : 'text-slate-400'
              }`}
            >
              {Math.min(notes.length, MAX_NOTES_LENGTH)} / {MAX_NOTES_LENGTH} characters
            </span>
          </div>

          <div className={`trip-notes-textarea-container ${error ? 'has-error' : ''}`}>
            <div className="trip-notes-icon-wrapper">
              <FileText size={16} />
            </div>
            <textarea
              id="special-trip-notes-input"
              value={notes}
              maxLength={MAX_NOTES_LENGTH}
              onChange={(e) => onNotesChange(e.target.value.slice(0, MAX_NOTES_LENGTH))}
              placeholder="e.g., Please enter via Gate 3 VIP porch, passenger has 2 large luggage bags, driver should coordinate in English/Hindi, maintain cabin temp at 22°C..."
              rows={2}
              className="trip-notes-textarea"
            />
          </div>

          {error && (
            <p className="field-error-message mt-1.5">
              <span>{error}</span>
            </p>
          )}
        </div>

        {/* Quick Suggestion Chips */}
        <div className="trip-notes-presets-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-2">
            <Sparkles size={13} className="text-amber-500" />
            <span>Quick Preferences:</span>
          </div>
          <div className="flex items-center flex-wrap gap-2">
            {POPULAR_NOTE_PRESETS.map((preset) => {
              const isAdded = notes.includes(preset);
              const separator = notes.trim() ? 2 : 0;
              const wouldExceed = notes.trim().length + separator + preset.length > MAX_NOTES_LENGTH;
              const isDisabled = isAdded || wouldExceed;

              return (
                <button
                  key={preset}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleAddPreset(preset)}
                  title={
                    isAdded
                      ? 'Preference already added'
                      : wouldExceed
                      ? 'Cannot add: would exceed 500 characters'
                      : undefined
                  }
                  className={`trip-notes-preset-chip ${isAdded ? 'active' : ''} ${
                    wouldExceed && !isAdded ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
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
