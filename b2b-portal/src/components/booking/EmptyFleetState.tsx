import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Car, Plus, ArrowRight, LayoutDashboard } from 'lucide-react';
import { ROUTES } from '../../routes/paths';

export interface EmptyFleetStateProps {
  /** Optional custom navigation handler */
  onAddVehicle?: () => void;
  /** Optional custom title override */
  title?: string;
  /** Optional custom description override */
  description?: string;
}

export const EmptyFleetState: React.FC<EmptyFleetStateProps> = ({
  onAddVehicle,
  title = 'Add your first vehicle to request for a driver',
  description = 'You do not have any vehicles registered in your company fleet yet. Please register your company vehicle first so our operations desk can assign a certified chauffeur for your trip schedule.',
}) => {
  const navigate = useNavigate();

  const handleAddFirstVehicle = () => {
    if (onAddVehicle) {
      onAddVehicle();
    } else {
      navigate(`${ROUTES.VEHICLES}?openAdd=true`);
    }
  };

  const handleGoToDashboard = () => {
    navigate(ROUTES.DASHBOARD);
  };

  return (
    <div className="empty-fleet-page-wrapper">
      <div className="empty-fleet-card">
        {/* Decorative Top Accent */}
        <div className="empty-fleet-top-accent" />

        {/* Header Icon & Status Pill */}
        <div className="empty-fleet-icon-wrapper">
          <div className="empty-fleet-icon-circle">
            <Car size={26} className="empty-fleet-car-icon" />
          </div>
          <span className="empty-fleet-badge-pill">Fleet Registration Required</span>
        </div>

        {/* Heading & Explanatory Body */}
        <div className="empty-fleet-text-block">
          <h2 id="empty-fleet-title" className="empty-fleet-title">
            {title}
          </h2>
          <p className="empty-fleet-desc">{description}</p>
        </div>

        {/* Action Buttons */}
        <div className="empty-fleet-actions">
          <button
            type="button"
            className="btn-empty-fleet-primary"
            onClick={handleAddFirstVehicle}
            id="btn-empty-fleet-add-vehicle"
          >
            <Plus size={15} strokeWidth={2.8} />
            <span>Add Your First Vehicle</span>
            <ArrowRight size={14} />
          </button>

          <button
            type="button"
            className="btn-empty-fleet-secondary"
            onClick={handleGoToDashboard}
          >
            <LayoutDashboard size={14} />
            <span>Back to Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmptyFleetState;

