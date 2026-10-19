import React from 'react';

export const FlowDivider: React.FC = () => {
  return (
    <div className="portal-flow-divider" aria-hidden="true">
      <svg
        viewBox="0 0 300 1000"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flow-divider-svg"
      >
        <defs>
          {/* Subtle Right-Side Fluid Backdrop Gradient */}
          <linearGradient id="flowBackdropGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F1F5F9" stopOpacity="0.65" />
            <stop offset="35%" stopColor="#EEF2FF" stopOpacity="0.45" />
            <stop offset="70%" stopColor="#F8FAFC" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#E0E7FF" stopOpacity="0.5" />
          </linearGradient>

          {/* Primary Flow Spine Stroke */}
          <linearGradient id="flowSpineStroke" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B50F0" stopOpacity="0" />
            <stop offset="20%" stopColor="#3B50F0" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.32" />
            <stop offset="80%" stopColor="#38BDF8" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3B50F0" stopOpacity="0" />
          </linearGradient>

          {/* Secondary Whisper Flow Line */}
          <linearGradient id="flowWhisperStroke" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#818CF8" stopOpacity="0" />
            <stop offset="30%" stopColor="#818CF8" stopOpacity="0.14" />
            <stop offset="65%" stopColor="#60A5FA" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
          </linearGradient>

          {/* Diffused Ambient Glow at Transition */}
          <radialGradient id="flowAmbientGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3B50F0" stopOpacity="0.12" />
            <stop offset="70%" stopColor="#6366F1" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#3B50F0" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Radial Glow behind the curve waist */}
        <ellipse cx="60" cy="500" rx="90" ry="240" fill="url(#flowAmbientGlow)" />

        {/* Fluid Organic Shaded Fill behind right card */}
        <path
          d="M 60 0 
             C 130 180, 20 450, 85 700 
             C 125 860, 60 940, 45 1000 
             L 300 1000 
             L 300 0 
             Z"
          fill="url(#flowBackdropGrad)"
        />

        {/* Secondary Dashed Accent Stream */}
        <path
          d="M 82 0 
             C 152 180, 42 450, 107 700 
             C 147 860, 82 940, 67 1000"
          stroke="url(#flowWhisperStroke)"
          strokeWidth="1.2"
          strokeDasharray="6 8"
          fill="none"
        />

        {/* Primary Elegant Flowing S-Curve Divider */}
        <path
          d="M 60 0 
             C 130 180, 20 450, 85 700 
             C 125 860, 60 940, 45 1000"
          stroke="url(#flowSpineStroke)"
          strokeWidth="1.8"
          fill="none"
        />
      </svg>
    </div>
  );
};
