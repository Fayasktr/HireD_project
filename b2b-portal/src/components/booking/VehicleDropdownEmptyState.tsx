import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Car, Plus } from 'lucide-react';
import { ROUTES } from '../../routes/paths';

/**
 * Interface Segregation Principle (ISP):
 * Minimal, cohesive contract strictly for empty vehicle fleet representation.
 */
export interface VehicleDropdownEmptyStateProps {
  /** Optional custom action callback. If omitted, defaults to navigating to ROUTES.VEHICLES */
  onAddVehicle?: () => void;
  /** Heading message displayed when no vehicles are available */
  title?: string;
  /** Explanatory helper message */
  description?: string;
  /** Action button text */
  buttonText?: string;
  /** Optional container class name for custom styling extensions */
  className?: string;
}

/**
 * Dedicated Empty State Component for the Vehicle Dropdown.
 *
 * Adheres to SOLID Principles:
 * - Single Responsibility Principle (SRP):
 *   Solely responsible for presenting the empty fleet state and prompting vehicle addition.
 * - Open/Closed Principle (OCP):
 *   Extensible via custom props (title, description, buttonText, onAddVehicle) without code changes.
 * - Liskov Substitution Principle (LSP):
 *   Safely handles event bubbling; any valid navigation or modal trigger can be substituted.
 * - Interface Segregation Principle (ISP):
 *   Consumes only the props required for rendering and triggering the addition action.
 * - Dependency Inversion Principle (DIP):
 *   Relies on the ROUTES abstraction and injected handlers rather than hardcoded URLs.
 */
export const VehicleDropdownEmptyState: React.FC<VehicleDropdownEmptyStateProps> = ({
  onAddVehicle,
  title = 'No vehicles registered in your fleet.',
  description = 'Add your first corporate vehicle so you can allocate it for this trip schedule.',
  buttonText = 'Add First Vehicle',
  className = '',
}) => {
  const navigate = useNavigate();

  const handleAction = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddVehicle) {
      onAddVehicle();
    } else {
      navigate(ROUTES.VEHICLES);
    }
  };

  return (
    <div
      className={`vehicle-dropdown-empty-state ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="vehicle-dropdown-empty-icon" aria-hidden="true">
        <Car size={20} strokeWidth={2} />
      </div>

      <p className="vehicle-dropdown-empty-title">{title}</p>

      {description && (
        <p className="vehicle-dropdown-empty-desc">{description}</p>
      )}

      <button
        type="button"
        onClick={handleAction}
        className="vehicle-dropdown-add-btn"
        aria-label={buttonText}
        id="btn-add-first-vehicle-dropdown"
      >
        <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
        <span>{buttonText}</span>
      </button>
    </div>
  );
};
