import React, { useState } from 'react';
import {
  Download,
  Plus,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';

export interface WelcomeBannerProps {
  companyName: string;
  onBookDriverClick: () => void;
}

export const WelcomeBanner: React.FC<WelcomeBannerProps> = ({
  companyName,
  onBookDriverClick,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Dynamic greeting based on current local hour
  const currentHour = new Date().getHours();
  const timeGreeting =
    currentHour < 12
      ? 'Good morning'
      : currentHour < 17
      ? 'Good afternoon'
      : 'Good evening';

  const handleExport = () => {
    setIsExporting(true);
    setExportNotice('Compiling real-time passenger transportation telemetry...');

    setTimeout(() => {
      setIsExporting(false);
      setExportNotice('Enterprise Fleet Report (PDF/CSV) dispatched successfully!');
      setTimeout(() => setExportNotice(null), 4000);
    }, 1200);
  };

  return (
    <div className="welcome-banner-card" role="region" aria-label="Welcome Overview">
      {/* Decorative Fleet Silhouette Illustration */}
      <div className="hidden lg:block absolute right-72 top-0 bottom-0 w-64 pointer-events-none opacity-85 overflow-hidden">
        <svg
          viewBox="0 0 320 120"
          className="w-full h-full object-contain"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle Skyline Backdrop */}
          <path
            d="M20 90V65H40V90H70V45H100V90H140V55H170V90H210V40H250V90H300V120H0V90H20Z"
            fill="#CBD5E1"
            fillOpacity="0.25"
          />
          {/* Road Perspective */}
          <path d="M0 110L320 110" stroke="#93C5FD" strokeWidth="2" strokeDasharray="6 4" />
          {/* Fleet Vehicle Illustration */}
          <g transform="translate(180, 52)">
            <rect x="10" y="22" width="70" height="24" rx="7" fill="#3B50F0" />
            <path d="M22 22L34 10H62L72 22H22Z" fill="#2563EB" />
            <circle cx="28" cy="46" r="7" fill="#1E293B" />
            <circle cx="28" cy="46" r="3" fill="#E2E8F0" />
            <circle cx="64" cy="46" r="7" fill="#1E293B" />
            <circle cx="64" cy="46" r="3" fill="#E2E8F0" />
            {/* Windshield */}
            <path d="M36 13H58L66 22H30L36 13Z" fill="#E0F2FE" />
            {/* GPS Pulse */}
            <circle cx="48" cy="4" r="5" fill="#3B82F6" />
            <circle cx="48" cy="4" r="10" stroke="#60A5FA" strokeWidth="1.5" opacity="0.6" />
          </g>
        </svg>
      </div>

      {/* Left Content */}
      <div className="relative z-10 max-w-xl">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {timeGreeting}, {companyName || 'ABC Technologies'}
          </h2>
          <span className="text-xl">👋</span>
          <span className="banner-pill-sla">
            <ShieldCheck size={13} className="text-sky-600" />
            <span>Enterprise SLA Active</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 font-medium">
          Here is your real-time passenger transportation & fleet overview.
        </p>

        {exportNotice && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-semibold border border-emerald-200 animate-in fade-in">
            <CheckCircle size={14} className="text-emerald-600" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* Right Quick Actions */}
      <div className="relative z-10 flex items-center gap-3 shrink-0 mt-3 sm:mt-0">
        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200/90 shadow-2xs transition active:scale-98"
        >
          <Download size={14} className={isExporting ? 'animate-bounce text-indigo-600' : 'text-slate-500'} />
          <span>{isExporting ? 'Exporting...' : 'Export Report'}</span>
        </button>

        <button
          type="button"
          onClick={onBookDriverClick}
          className="btn-primary-indigo h-10 px-4 gap-1.5 text-xs font-bold"
        >
          <Plus size={16} />
          <span>Book a Driver</span>
        </button>
      </div>
    </div>
  );
};

export default WelcomeBanner;
