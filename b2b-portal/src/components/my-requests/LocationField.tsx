import React from 'react';
import { MapPin } from 'lucide-react';

/**
 * SOLID Principles:
 * - SRP: Exclusively handles the rendering and user interactions of a location selection field.
 * - OCP: Open for visual/theme extensions (custom icons, themes, placeholders) via props without modifying internal logic.
 * - LSP: Provides a consistent, accessible button/input interface contract.
 * - ISP: Exposes only location-relevant props.
 * - DIP: Relies on abstract callback (onOpenMap) rather than concrete map implementations.
 */
export interface LocationFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  themeColor?: 'indigo' | 'emerald';
  icon?: React.ReactNode;
  onOpenMap: () => void;
}

export const LocationField: React.FC<LocationFieldProps> = ({
  id,
  label,
  value,
  placeholder = 'Click to select location on map...',
  error,
  disabled = false,
  required = true,
  themeColor = 'indigo',
  icon,
  onOpenMap,
}) => {
  const isEmerald = themeColor === 'emerald';
  const iconColorClass = isEmerald ? 'text-emerald-500' : 'text-indigo-500';
  const defaultIcon = <MapPin size={13} className={iconColorClass} />;

  const handleFieldClick = () => {
    if (disabled) return;
    onOpenMap();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenMap();
    }
  };

  return (
    <div className="etrm-field">
      {/* Label Row — Clean, without separate "Select on Map" button */}
      <div className="etrm-label-row">
        <label htmlFor={id} className="etrm-label">
          {icon || defaultIcon}
          <span>{label}</span>
          {required && <span className="etrm-required">*</span>}
        </label>
      </div>

      {/* Clickable Field Container — Clicking anywhere opens the map */}
      <div
        className={`etrm-input-action-wrapper etrm-clickable-field${disabled ? ' disabled' : ''}`}
        onClick={handleFieldClick}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="dialog"
        aria-label={`${label}: ${value || 'Not selected, click to choose on map'}`}
        title={`Click to select ${label.toLowerCase()} on map`}
      >
        <input
          id={id}
          type="text"
          value={value}
          readOnly
          placeholder={placeholder}
          className={`etrm-input etrm-input-with-action etrm-input-clickable${
            error ? ' etrm-input-error' : ''
          }${isEmerald ? ' emerald-focus' : ''}`}
          disabled={disabled}
          tabIndex={-1}
        />
        <button
          type="button"
          className={`etrm-input-action-icon-btn${isEmerald ? ' emerald' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            handleFieldClick();
          }}
          disabled={disabled}
          title={`Choose ${label} on map`}
          aria-label={`Choose ${label} on map`}
        >
          <MapPin size={15} />
        </button>
      </div>

      {error && <span className="etrm-error-msg">{error}</span>}
    </div>
  );
};

export default LocationField;
