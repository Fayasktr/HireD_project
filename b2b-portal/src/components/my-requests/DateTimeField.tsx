import React, { useRef } from 'react';

/**
 * SOLID Principles:
 * - SRP: Exclusively handles date or time input rendering and opens the native picker selector on click.
 * - OCP: Extensible for both 'date' and 'time' variants with custom constraints (min, max) and icons.
 * - LSP: Provides a polymorphic interface for date and time fields with identical interaction guarantees.
 * - ISP: Exposes only date/time-specific properties.
 * - DIP: Encapsulates browser DOM showPicker() logic, insulating the parent modal from low-level DOM APIs.
 */
export interface DateTimeFieldProps {
  id: string;
  type: 'date' | 'time';
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  icon?: React.ReactNode;
}

export const DateTimeField: React.FC<DateTimeFieldProps> = ({
  id,
  type,
  label,
  value,
  onChange,
  min,
  max,
  error,
  disabled = false,
  required = true,
  icon,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const openSelector = () => {
    if (disabled) return;
    if (inputRef.current) {
      try {
        inputRef.current.showPicker();
      } catch {
        inputRef.current.focus();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openSelector();
    }
  };

  return (
    <div className="etrm-field">
      <label htmlFor={id} className="etrm-label">
        {icon}
        <span>{label}</span>
        {required && <span className="etrm-required">*</span>}
      </label>

      {/* Clickable field wrapper — Clicking anywhere opens the date/time selector */}
      <div
        className={`etrm-input-action-wrapper etrm-clickable-field${disabled ? ' disabled' : ''}`}
        onClick={openSelector}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${label}: ${value || 'Not set, click to select'}`}
        title={`Click to open ${type === 'date' ? 'date' : 'time'} selector`}
      >
        <input
          ref={inputRef}
          id={id}
          type={type}
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          onClick={(e) => {
            e.stopPropagation();
            openSelector();
          }}
          className={`etrm-input etrm-input-clickable${error ? ' etrm-input-error' : ''}`}
          disabled={disabled}
          title={`Click to open ${type === 'date' ? 'date' : 'time'} selector`}
        />
      </div>

      {error && <span className="etrm-error-msg">{error}</span>}
    </div>
  );
};

export default DateTimeField;
