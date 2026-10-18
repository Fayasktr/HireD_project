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
      <div className="banner-artwork" aria-hidden="true">
        <img src="/mobile-hero-fleet.webp" alt="" className="banner-fleet-illustration" />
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
