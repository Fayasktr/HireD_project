import React from 'react';
import { ShieldCheck, Clock, Users } from 'lucide-react';

export const ProtocolBanner: React.FC = () => {
  return (
    <div className="protocol-banner">
      <div className="protocol-items-group">
        {/* Item 1: Executive Protocol */}
        <div className="protocol-item">
          <div className="protocol-icon-circle">
            <ShieldCheck size={18} />
          </div>
          <p className="protocol-text-main">
            <strong>Executive Protocol Enforced:</strong> All allocated drivers carry vetted background
            credentials and corporate NDAs.
          </p>
        </div>

        {/* Item 2: SLA Target */}
        <div className="protocol-item">
          <Clock size={16} className="text-slate-400" />
          <div className="protocol-stat-item">
            <span className="protocol-stat-label">SLA Target:</span>
            <span className="protocol-stat-val text-indigo-950 font-bold">15 Min Allocation</span>
          </div>
        </div>

        {/* Item 3: Active Dispatchers */}
        <div className="protocol-item">
          <Users size={16} className="text-slate-400" />
          <div className="protocol-stat-item">
            <span className="protocol-stat-label">Active Dispatchers on Duty:</span>
            <span className="protocol-stat-val">
              <span className="indicator-green" /> 6
            </span>
          </div>
        </div>
      </div>

      {/* Right Illustration: Stylized Executive Van with GPS beacon */}
      <div className="protocol-illustration-wrapper hidden md:flex">
        <svg
          width="130"
          height="54"
          viewBox="0 0 130 54"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Subtle radar ripple */}
          <circle cx="95" cy="18" r="14" stroke="#818CF8" strokeWidth="1" strokeDasharray="2 2" opacity="0.4" />
          <circle cx="95" cy="18" r="6" fill="#3B50F0" fillOpacity="0.15" />
          <circle cx="95" cy="18" r="2.5" fill="#3B50F0" />

          {/* Car silhouette */}
          <path
            d="M20 38C20 36 22 34 25 34H88C91 34 94 36 96 38L102 40C104 41 105 43 105 45V48H12V45C12 43 13 41 15 40L20 38Z"
            fill="#E2E8F0"
          />
          {/* Van cabin */}
          <path
            d="M32 23C34 23 36 21 39 19L50 14C52 13 55 12 58 12H84C88 12 91 14 93 17L100 28H28L32 23Z"
            fill="#CBD5E1"
          />
          {/* Windows */}
          <path
            d="M42 20L51 15H66V26H38L42 20Z"
            fill="#3B82F6"
            fillOpacity="0.75"
          />
          <path
            d="M69 15H82C84 15 86 16 88 18L93 26H69V15Z"
            fill="#3B82F6"
            fillOpacity="0.75"
          />
          {/* Wheels */}
          <circle cx="35" cy="46" r="6.5" fill="#1E293B" />
          <circle cx="35" cy="46" r="2.5" fill="#94A3B8" />
          <circle cx="85" cy="46" r="6.5" fill="#1E293B" />
          <circle cx="85" cy="46" r="2.5" fill="#94A3B8" />
          {/* Road shadow */}
          <ellipse cx="60" cy="51" rx="48" ry="2.5" fill="#CBD5E1" opacity="0.5" />
        </svg>
      </div>
    </div>
  );
};
