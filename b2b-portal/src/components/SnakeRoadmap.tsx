import React from 'react';
import { BarChart3, Clock, ShieldCheck } from 'lucide-react';

export const SnakeRoadmap: React.FC = () => {
  return (
    <div className="snake-roadmap-container" aria-label="Partner Operations Roadmap">
      {/* Curvy Snake Driver Route Roadmap - Downward Flow for All Screens */}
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
