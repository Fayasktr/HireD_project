import React from 'react';

export const TruckIllustration: React.FC = () => {
  return (
    <div className="truck-illustration-wrapper" aria-hidden="true">
      <svg
        viewBox="0 0 500 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="truck-svg"
      >
        <defs>
          <linearGradient id="roadGlow" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B50F0" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#3B50F0" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="beamGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="truckBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        </defs>

        {/* Road and subtle motion paths */}
        <path
          d="M -50 210 Q 200 195 520 135"
          stroke="#E2E8F0"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M -50 218 Q 200 203 520 143"
          stroke="#CBD5E1"
          strokeWidth="1.2"
          strokeDasharray="8 8"
          fill="none"
        />
        {/* Soft road ground shadow */}
        <ellipse cx="140" cy="208" rx="140" ry="8" fill="rgba(148, 163, 184, 0.25)" />

        {/* Light beam from front headlight */}
        <polygon
          points="215,180 460,130 470,165 215,190"
          fill="url(#beamGradient)"
        />

        {/* Truck Group */}
        <g id="truck">
          {/* Main Cargo Container */}
          <rect
            x="30"
            y="70"
            width="130"
            height="115"
            rx="6"
            fill="url(#truckBodyGrad)"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          {/* Subtle container vertical ridges */}
          <line x1="62" y1="74" x2="62" y2="180" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="95" y1="74" x2="95" y2="180" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="128" y1="74" x2="128" y2="180" stroke="#E2E8F0" strokeWidth="1" />

          {/* Under-chassis connecting bar */}
          <rect x="25" y="180" width="180" height="8" rx="2" fill="#94A3B8" />

          {/* Truck Cabin */}
          <path
            d="M 160 100 
               C 160 90, 165 85, 175 85 
               L 195 85 
               C 205 85, 215 95, 218 108 
               L 223 138 
               C 225 145, 225 180, 225 182 
               L 160 182 
               Z"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Cabin Windshield */}
          <path
            d="M 175 92 
               L 194 92 
               C 201 92, 207 98, 209 106 
               L 213 125 
               L 175 125 
               Z"
            fill="#334155"
          />

          {/* Side Mirror */}
          <rect x="210" y="112" width="4" height="12" rx="1" fill="#64748B" />

          {/* Front Grille Panel */}
          <rect
            x="192"
            y="135"
            width="28"
            height="42"
            rx="4"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1"
          />
          {/* Grille Bars */}
          <line x1="196" y1="145" x2="216" y2="145" stroke="#93C5FD" strokeWidth="1.5" />
          <line x1="196" y1="153" x2="216" y2="153" stroke="#93C5FD" strokeWidth="1.5" />
          <line x1="196" y1="161" x2="216" y2="161" stroke="#93C5FD" strokeWidth="1.5" />
          <line x1="196" y1="169" x2="216" y2="169" stroke="#93C5FD" strokeWidth="1.5" />

          {/* Headlight */}
          <circle cx="218" cy="180" r="5" fill="#3B82F6" opacity="0.9" />
          <circle cx="218" cy="180" r="2.5" fill="#FFFFFF" />

          {/* Wheels */}
          {/* Wheel 1 (Rear left) */}
          <g>
            <rect x="42" y="174" width="22" height="22" rx="5" fill="#1E293B" />
            <circle cx="53" cy="185" r="5" fill="#3B50F0" />
            <circle cx="53" cy="185" r="2" fill="#FFFFFF" />
          </g>

          {/* Wheel 2 (Rear right) */}
          <g>
            <rect x="70" y="174" width="22" height="22" rx="5" fill="#1E293B" />
            <circle cx="81" cy="185" r="5" fill="#3B50F0" />
            <circle cx="81" cy="185" r="2" fill="#FFFFFF" />
          </g>

          {/* Wheel 3 (Front) */}
          <g>
            <rect x="175" y="174" width="24" height="24" rx="5" fill="#1E293B" />
            <circle cx="187" cy="186" r="6" fill="#3B50F0" />
            <circle cx="187" cy="186" r="2" fill="#FFFFFF" />
          </g>
        </g>
      </svg>
    </div>
  );
};
