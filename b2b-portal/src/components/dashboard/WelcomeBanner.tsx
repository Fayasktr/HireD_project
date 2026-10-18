import React, { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';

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
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  });

  return (
    <div className="welcome-banner-card" role="region" aria-label="Welcome Overview">
      <div className="banner-artwork" aria-hidden="true">
        <img src="/mobile-hero-fleet.webp" alt="" className="banner-fleet-illustration" />
      </div>

      {/* Left Content */}
      <div className="relative z-10 max-w-xl">
        <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {timeGreeting}, {companyName || 'ABC Technologies'}
          </h2>
          <span className="text-xl" aria-hidden="true">👋</span>
          <span className="banner-pill-sla">
            <ShieldCheck size={13} className="text-sky-600" />
            <span>Enterprise SLA Active</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 font-medium">
          Here is your real-time passenger transportation &amp; fleet overview.
        </p>
      </div>

      {/* Right Quick Action: Book a Driver (Perfect spacing & alignment) */}
      <div className="relative z-10 flex items-center shrink-0">
        <button
          type="button"
          onClick={onBookDriverClick}
          className="btn-primary-indigo welcome-banner-btn shadow-md hover:shadow-lg transition cursor-pointer"
        >
          <Plus size={16} />
          <span>Book a Driver</span>
        </button>
      </div>
    </div>
  );
};

export default WelcomeBanner;
