import React, { useId } from 'react';

export interface DriverDropoffIllustrationProps {
  idPrefix?: string;
}

export const DriverDropoffIllustration: React.FC<DriverDropoffIllustrationProps> = ({ idPrefix }) => {
  const reactId = useId().replace(/:/g, '');
  const prefix = idPrefix ? `${idPrefix}-` : `lux-${reactId}-`;

  return (
    <div className="driver-dropoff-illustration-wrapper" aria-hidden="true">
      <svg
        viewBox="0 0 540 215"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="driver-dropoff-svg"
      >
        <defs>
          {/* Luxury Metallic Obsidian Gradient */}
          <linearGradient id={`${prefix}luxuryBodyGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2A3447" />
            <stop offset="35%" stopColor="#1E2638" />
            <stop offset="75%" stopColor="#111827" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>

          {/* Chrome Trim Accent Gradient */}
          <linearGradient id={`${prefix}chromeTrimGrad`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>

          {/* Luxury Privacy Glass Gradient */}
          <linearGradient id={`${prefix}privacyGlassGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
            <stop offset="40%" stopColor="#1E293B" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
          </linearGradient>

          {/* LED Laser Headlight Glow */}
          <linearGradient id={`${prefix}laserBeamGrad`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.5" />
            <stop offset="60%" stopColor="#818CF8" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </linearGradient>

          {/* Luxury Welcome Light Carpet (Puddle light projection on ground) */}
          <radialGradient id={`${prefix}welcomeCarpetGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#3B82F6" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </radialGradient>

          {/* Destination Pin Ambient Pulse */}
          <radialGradient id={`${prefix}luxPinPulse`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3B50F0" stopOpacity="0.4" />
            <stop offset="70%" stopColor="#6366F1" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#3B50F0" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ================= Perspective Roadway ================= */}
        <path
          d="M -30 200 Q 230 190 560 148"
          stroke="#E2E8F0"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M -30 207 Q 230 197 560 155"
          stroke="#CBD5E1"
          strokeWidth="1.2"
          strokeDasharray="10 8"
          fill="none"
        />

        {/* Welcome Light Carpet Projection (Puddle Light between door and curb) */}
        <ellipse cx="250" cy="188" rx="60" ry="12" fill={`url(#${prefix}welcomeCarpetGlow)`} />
        {/* Subtle illuminated chevron lines inside welcome light carpet */}
        <path d="M 230 187 L 245 184 L 260 187" stroke="#93C5FD" strokeWidth="1" opacity="0.6" fill="none" />
        <path d="M 240 190 L 255 187 L 270 190" stroke="#93C5FD" strokeWidth="1" opacity="0.5" fill="none" />

        {/* Drop-off Destination Pin on the right */}
        <g id={`${prefix}destination-pin`}>
          <ellipse cx="455" cy="166" rx="42" ry="11" fill={`url(#${prefix}luxPinPulse)`} />
          <ellipse cx="455" cy="166" rx="22" ry="6" stroke="#3B50F0" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
          <ellipse cx="455" cy="166" rx="6" ry="2.5" fill="#3B50F0" />

          {/* Pin Marker */}
          <path
            d="M 455 116 
               C 446 116, 439 123, 439 132 
               C 439 144, 455 163, 455 163 
               C 455 163, 471 144, 471 132 
               C 471 123, 464 116, 455 116 
               Z"
            fill="#3B50F0"
          />
          <circle cx="455" cy="131" r="5" fill="#FFFFFF" />
          <circle cx="455" cy="131" r="2.5" fill="#3B50F0" />
        </g>

        {/* LED Laser Headlight Beam */}
        <polygon
          points="272,156 505,120 515,148 272,168"
          fill={`url(#${prefix}laserBeamGrad)`}
        />

        {/* Soft Under-Car Shadow */}
        <ellipse cx="160" cy="191" rx="130" ry="8" fill="rgba(15, 23, 42, 0.4)" />

        {/* ================= Client VIP / Passenger ================= */}
        <g id={`${prefix}vip-client`}>
          {/* Shadow beneath client */}
          <ellipse cx="320" cy="189" rx="15" ry="4" fill="rgba(15, 23, 42, 0.35)" />

          {/* Head & Hair */}
          <circle cx="320" cy="116" r="7.5" fill="#0F172A" />

          {/* Tailored Suit Jacket */}
          <path
            d="M 312 125 
               C 312 123, 328 123, 328 125 
               L 332 156 
               L 309 156 
               Z"
            fill="#1E293B"
          />
          {/* White shirt collar accent */}
          <polygon points="318,125 322,125 320,132" fill="#FFFFFF" />
          {/* Blue tie */}
          <line x1="320" y1="130" x2="320" y2="142" stroke="#3B50F0" strokeWidth="1.8" />

          {/* Trousers */}
          <line x1="315" y1="156" x2="313" y2="186" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
          <line x1="324" y1="156" x2="327" y2="186" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />

          {/* Oxford Shoes */}
          <ellipse cx="312" cy="187" rx="4.5" ry="2.2" fill="#020617" />
          <ellipse cx="328" cy="187" rx="4.5" ry="2.2" fill="#020617" />

          {/* Luxury Leather Briefcase */}
          <rect x="331" y="147" width="13" height="10" rx="2" fill="#3B50F0" />
          <rect x="331" y="147" width="13" height="10" rx="2" stroke="#1E293B" strokeWidth="1" fill="none" />
          <path d="M 335 147 L 335 143 C 335 142, 341 142, 341 143 L 341 147" stroke="#1E293B" strokeWidth="1.2" fill="none" />
        </g>

        {/* ================= Professional Chauffeur / Driver ================= */}
        <g id={`${prefix}chauffeur-driver`}>
          {/* Standing politely near driver side door / open door stance */}
          <ellipse cx="236" cy="188" rx="11" ry="3.5" fill="rgba(15, 23, 42, 0.25)" />
          {/* Chauffeur Head with Cap */}
          <circle cx="236" cy="120" r="6" fill="#1E293B" />
          {/* Chauffeur Cap Visor */}
          <path d="M 234 118 L 243 118" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
          {/* Chauffeur Uniform */}
          <path
            d="M 230 127 
               C 230 125, 242 125, 242 127 
               L 244 154 
               L 228 154 
               Z"
            fill="#334155"
          />
          {/* Uniform white collar & badge */}
          <polygon points="234,127 238,127 236,132" fill="#FFFFFF" />
          <circle cx="233" cy="135" r="1" fill="#FBBF24" />
          {/* Chauffeur Trousers */}
          <line x1="232" y1="154" x2="231" y2="185" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="239" y1="154" x2="241" y2="185" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="230" cy="186" rx="3.5" ry="1.8" fill="#0F172A" />
          <ellipse cx="242" cy="186" rx="3.5" ry="1.8" fill="#0F172A" />
        </g>

        {/* ================= Luxury Executive Car (Sedan Silhouette) ================= */}
        <g id={`${prefix}luxury-car`}>
          {/* Aerodynamic Luxury Body (Sleek low hood, elongated wheelbase) */}
          <path
            d="M 38 168 
               C 36 158, 42 150, 56 148 
               L 95 146 
               C 112 131, 132 113, 160 110 
               L 218 110 
               C 242 110, 256 122, 266 140 
               L 276 146 
               C 283 151, 285 160, 283 168 
               L 278 174 
               C 272 176, 265 176, 258 176 
               L 48 176 
               C 42 176, 38 173, 38 168 
               Z"
            fill={`url(#${prefix}luxuryBodyGrad)`}
            stroke="#1E293B"
            strokeWidth="1.2"
          />

          {/* Chrome Character Line across the side */}
          <path
            d="M 52 152 
               C 110 150, 210 148, 276 150"
            stroke={`url(#${prefix}chromeTrimGrad)`}
            strokeWidth="1.2"
          />

          {/* Sleek Panoramic Glass Roof Profile */}
          <path
            d="M 103 145 
               C 116 129, 134 113, 160 111 
               L 216 111 
               C 236 111, 248 123, 257 141 
               L 103 145 
               Z"
            fill={`url(#${prefix}privacyGlassGrad)`}
          />

          {/* Chrome Window Surround Frame */}
          <path
            d="M 102 145 
               C 115 128, 134 112, 160 110 
               L 216 110 
               C 237 110, 249 122, 258 141"
            stroke={`url(#${prefix}chromeTrimGrad)`}
            strokeWidth="1.4"
            fill="none"
          />

          {/* B-Pillar divider (Gloss black) */}
          <line x1="168" y1="112" x2="168" y2="144" stroke="#0F172A" strokeWidth="3" />

          {/* Window Glass Reflection Flare */}
          <path
            d="M 172 113 L 210 113 L 222 138 L 172 138 Z"
            fill="#FFFFFF"
            opacity="0.12"
          />

          {/* Flush Chrome Door Handles */}
          <rect x="134" y="150" width="10" height="2.2" rx="1" fill={`url(#${prefix}chromeTrimGrad)`} />
          <rect x="186" y="150" width="10" height="2.2" rx="1" fill={`url(#${prefix}chromeTrimGrad)`} />

          {/* Aerodynamic Side Mirror */}
          <path
            d="M 234 136 C 240 136, 243 139, 241 142 L 232 142 Z"
            fill="#1E293B"
          />
          <line x1="234" y1="140" x2="242" y2="140" stroke="#38BDF8" strokeWidth="1" />

          {/* Laser LED Matrix Headlight */}
          <path
            d="M 276 150 C 282 152, 284 156, 281 161 L 271 159 Z"
            fill="#38BDF8"
          />
          <circle cx="277" cy="154" r="1.5" fill="#FFFFFF" />

          {/* Executive Sleek Taillight Strip (Continuous Red LED Bar) */}
          <path
            d="M 38 155 C 36 157, 37 163, 40 165 L 44 161 Z"
            fill="#EF4444"
          />
          <line x1="40" y1="160" x2="48" y2="160" stroke="#F87171" strokeWidth="1.2" />

          {/* Front Chrome Grille / Bumper Trim */}
          <path
            d="M 279 164 L 282 170"
            stroke={`url(#${prefix}chromeTrimGrad)`}
            strokeWidth="1.5"
          />

          {/* Lower Chrome Side Sill Accent */}
          <line x1="102" y1="174" x2="218" y2="174" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1.4" />

          {/* ================= Front Luxury Alloy Wheel ================= */}
          <g id={`${prefix}front-wheel`}>
            <circle cx="236" cy="174" r="15" fill="#020617" />
            <circle cx="236" cy="174" r="12" fill="#1E293B" />
            {/* Diamond Cut Multi-spoke Rim */}
            <circle cx="236" cy="174" r="10" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1.5" fill="none" />
            <circle cx="236" cy="174" r="5" fill="#0F172A" />
            <circle cx="236" cy="174" r="2.5" fill="#3B50F0" />
            {/* Spokes */}
            <line x1="236" y1="164" x2="236" y2="184" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="226" y1="174" x2="246" y2="174" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="229" y1="167" x2="243" y2="181" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="243" y1="167" x2="229" y2="181" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
          </g>

          {/* ================= Rear Luxury Alloy Wheel ================= */}
          <g id={`${prefix}rear-wheel`}>
            <circle cx="78" cy="174" r="15" fill="#020617" />
            <circle cx="78" cy="174" r="12" fill="#1E293B" />
            {/* Diamond Cut Multi-spoke Rim */}
            <circle cx="78" cy="174" r="10" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1.5" fill="none" />
            <circle cx="78" cy="174" r="5" fill="#0F172A" />
            <circle cx="78" cy="174" r="2.5" fill="#3B50F0" />
            {/* Spokes */}
            <line x1="78" y1="164" x2="78" y2="184" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="68" y1="174" x2="88" y2="174" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="71" y1="167" x2="85" y2="181" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
            <line x1="85" y1="167" x2="71" y2="181" stroke={`url(#${prefix}chromeTrimGrad)`} strokeWidth="1" />
          </g>
        </g>
      </svg>
    </div>
  );
};
