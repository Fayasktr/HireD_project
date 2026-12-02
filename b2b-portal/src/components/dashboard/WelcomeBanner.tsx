import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { resolveCompanyName } from '../../utils/companyName';

export interface WelcomeBannerProps {
  companyName: string;
  onBookDriverClick: () => void;
}

export const WelcomeBanner: React.FC<WelcomeBannerProps> = ({
  companyName,
  onBookDriverClick,
}) => {
  // Pure local initial state for time greeting
  const [timeGreeting] = useState(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour >= 17 && hour < 21) return 'Good evening';
    return 'Welcome back';
  });

  const displayCompanyName = resolveCompanyName(companyName);

  return (
    <div className="welcome-banner-card" role="region" aria-label="Welcome Overview">
      {/* Left Content */}
      <div className="welcome-banner-left">
        <h2 className="welcome-banner-heading">
          {timeGreeting}, {displayCompanyName} <span className="inline-block" aria-hidden="true">👋</span>
        </h2>
        <div className="welcome-banner-sub-row">
          <p className="welcome-banner-subtext">
            Your corporate transportation overview for today.
          </p>
        </div>
      </div>

      {/* Right Quick Action: + Book a Driver */}
      <div className="welcome-banner-actions">
        <button
          type="button"
          onClick={onBookDriverClick}
          className="btn-primary-purple welcome-banner-btn cursor-pointer"
        >
          <Plus size={16} />
          <span>Book a Driver</span>
        </button>
      </div>
    </div>
  );
};

export default WelcomeBanner;
