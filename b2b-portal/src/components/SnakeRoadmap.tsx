import React from 'react';
import { BarChart3, Clock, ShieldCheck } from 'lucide-react';

export interface SnakeRoadmapProps {
  variant?: 'desktop' | 'mobile-wrap';
}

export const SnakeRoadmap: React.FC<SnakeRoadmapProps> = ({ variant = 'desktop' }) => {
  if (variant === 'mobile-wrap') {
    return (
      <div className="mobile-snake-wrap" aria-label="Partner Operations Roadmap">
        {/* Curvy Road SVG running strictly OUTSIDE the form:
            - Starts at top-left margin (x: 12, y: 16)
            - Snakes down the dedicated left corridor (x: 10-14, outside card left edge)
            - Sweeps across the bottom margin (y: 548, outside card bottom edge)
            - Ends at bottom-right margin (x: 356, y: 548, outside card right edge)
        */}
        <svg
          viewBox="0 0 380 570"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="mobile-snake-road-svg"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="mobRoadTrackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3B50F0" stopOpacity="0.25" />
              <stop offset="50%" stopColor="#6366F1" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.25" />
            </linearGradient>

            <linearGradient id="mobRoadDashGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3B50F0" />
              <stop offset="48%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {/* Ambient road glow track - strictly outside the form component */}
          <path
            d="M 12 16 C 4 120, 16 240, 8 360 C 4 440, 14 505, 24 532 C 60 550, 160 552, 260 552 C 300 552, 335 550, 356 548"
            stroke="url(#mobRoadTrackGrad)"
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
          />

          {/* Outer Road Pavement / Curbs */}
          <path
            d="M 12 16 C 4 120, 16 240, 8 360 C 4 440, 14 505, 24 532 C 60 550, 160 552, 260 552 C 300 552, 335 550, 356 548"
            stroke="#CBD5E1"
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
          />

          {/* Inner Asphalt Surface */}
          <path
            d="M 12 16 C 4 120, 16 240, 8 360 C 4 440, 14 505, 24 532 C 60 550, 160 552, 260 552 C 300 552, 335 550, 356 548"
            stroke="#F8FAFC"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />

          {/* Center Dashed Navigation Line (Driver's Lane) */}
          <path
            d="M 12 16 C 4 120, 16 240, 8 360 C 4 440, 14 505, 24 532 C 60 550, 160 552, 260 552 C 300 552, 335 550, 356 548"
            stroke="url(#mobRoadDashGrad)"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Waypoint 1 Pulse (Start: Top-Left of Form outside card) */}
          <circle cx="12" cy="16" r="9" fill="rgba(59, 80, 240, 0.18)" />
          <circle cx="12" cy="16" r="4" fill="#3B50F0" />

          {/* Waypoint 2 Pulse (Mid-Turn: Faster Coordination outside card) */}
          <circle cx="24" cy="532" r="9" fill="rgba(99, 102, 241, 0.18)" />
          <circle cx="24" cy="532" r="4" fill="#6366F1" />

          {/* Waypoint 3 Pulse (Destination: Bottom-Right of Form outside card) */}
          <circle cx="356" cy="548" r="10" fill="rgba(16, 185, 129, 0.2)" />
          <circle cx="356" cy="548" r="4.5" fill="#10B981" />

          {/* Forward Route Trail towards Car Illustration */}
          <circle cx="356" cy="562" r="3.5" fill="rgba(16, 185, 129, 0.3)" />
        </svg>

        {/* Milestone 1: Start at Top-Left of the Form (Outside card in top margin) */}
        <div className="mobile-milestone mobile-milestone-top-left">
          <div className="milestone-node milestone-node-start">
            <BarChart3 size={13} />
          </div>
          <div className="milestone-text">
            <h4 className="milestone-title">Real-time visibility</h4>
            <p className="milestone-desc">Track trips & operations</p>
          </div>
        </div>

        {/* Milestone 2: Mid-way along the road curve (Outside card in bottom margin) */}
        <div className="mobile-milestone mobile-milestone-mid">
          <div className="milestone-node milestone-node-mid">
            <Clock size={13} />
          </div>
          <div className="milestone-text">
            <h4 className="milestone-title">Faster coordination</h4>
            <p className="milestone-desc">Work seamlessly with HireD</p>
          </div>
        </div>

        {/* Milestone 3: End at Bottom-Right of the Form (Outside card in bottom margin) */}
        <div className="mobile-milestone mobile-milestone-bottom-right">
          <div className="milestone-node milestone-node-dest">
            <ShieldCheck size={13} />
          </div>
          <div className="milestone-text">
            <h4 className="milestone-title">Secure & reliable</h4>
            <p className="milestone-desc">Always protected</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="snake-roadmap-container" aria-label="Partner Operations Roadmap">
      {/* Curvy Snake Driver Route Roadmap - Downward Flow for Desktop Screens */}
      <svg
        viewBox="0 0 340 216"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="snake-road-svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="roadTrackGradVert" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B50F0" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.15" />
          </linearGradient>

          <linearGradient id="roadDashGradVert" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B50F0" />
            <stop offset="48%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        {/* Ambient road glow */}
        <path
          d="M 22 20 C 22 62, 178 56, 178 98 C 178 140, 32 134, 32 176 C 32 198, 95 210, 150 212"
          stroke="url(#roadTrackGradVert)"
          strokeWidth="16"
          strokeLinecap="round"
          fill="none"
        />

        {/* Outer Road Pavement / Curbs */}
        <path
          d="M 22 20 C 22 62, 178 56, 178 98 C 178 140, 32 134, 32 176 C 32 198, 95 210, 150 212"
          stroke="#CBD5E1"
          strokeWidth="8"
          strokeLinecap="round"
          fill="none"
        />

        {/* Inner Asphalt Surface */}
        <path
          d="M 22 20 C 22 62, 178 56, 178 98 C 178 140, 32 134, 32 176 C 32 198, 95 210, 150 212"
          stroke="#F8FAFC"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />

        {/* Center Dashed Navigation Line (Driver's Lane) */}
        <path
          d="M 22 20 C 22 62, 178 56, 178 98 C 178 140, 32 134, 32 176 C 32 198, 95 210, 150 212"
          stroke="url(#roadDashGradVert)"
          strokeWidth="1.8"
          strokeDasharray="4 4"
          strokeLinecap="round"
          fill="none"
        />

        {/* Waypoint 1 Pulse (Start: Real-Time) */}
        <circle cx="22" cy="20" r="10" fill="rgba(59, 80, 240, 0.12)" />
        <circle cx="22" cy="20" r="4" fill="#3B50F0" />

        {/* Waypoint 2 Pulse (Mid: Faster Coordination) */}
        <circle cx="178" cy="98" r="10" fill="rgba(99, 102, 241, 0.12)" />
        <circle cx="178" cy="98" r="4" fill="#6366F1" />

        {/* Waypoint 3 Pulse (Destination: Secure & Reliable) */}
        <circle cx="32" cy="176" r="10" fill="rgba(16, 185, 129, 0.12)" />
        <circle cx="32" cy="176" r="4" fill="#10B981" />

        {/* Forward Route Trail towards Executive Drop-off Car */}
        <circle cx="150" cy="212" r="5" fill="rgba(59, 80, 240, 0.15)" />
        <circle cx="150" cy="212" r="2.5" fill="#3B50F0" />
      </svg>

      {/* Milestone 1: Real-Time Visibility (Top-Left) */}
      <div className="snake-milestone snake-milestone-1">
        <div className="milestone-node milestone-node-start">
          <BarChart3 size={13} />
        </div>
        <div className="milestone-text">
          <h4 className="milestone-title">Real-time visibility</h4>
          <p className="milestone-desc">Track trips & operations</p>
        </div>
      </div>

      {/* Milestone 2: Faster Coordination (Middle-Right) */}
      <div className="snake-milestone snake-milestone-2">
        <div className="milestone-node milestone-node-mid">
          <Clock size={13} />
        </div>
        <div className="milestone-text">
          <h4 className="milestone-title">Faster coordination</h4>
          <p className="milestone-desc">Work seamlessly with HireD</p>
        </div>
      </div>

      {/* Milestone 3: Secure and Reliable (Bottom-Left) */}
      <div className="snake-milestone snake-milestone-3">
        <div className="milestone-node milestone-node-dest">
          <ShieldCheck size={13} />
        </div>
        <div className="milestone-text">
          <h4 className="milestone-title">Secure & reliable</h4>
          <p className="milestone-desc">Always protected</p>
        </div>
      </div>
    </div>
  );
};
