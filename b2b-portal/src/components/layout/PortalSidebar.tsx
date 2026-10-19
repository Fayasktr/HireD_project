import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  Radio,
  Clock,
  Receipt,
  Users,
  Building2,
  HelpCircle,
  Headphones,
  PhoneCall,
  CheckCircle,
} from 'lucide-react';

interface SidebarProps {
  activeTab?: string;
  activeTripsCount?: number;
  myRequestsCount?: number;
}

export const PortalSidebar: React.FC<SidebarProps> = ({
  activeTab = 'active-trips',
  activeTripsCount = 2,
  myRequestsCount = 12,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isCurrent = (path: string, key: string) => {
    if (activeTab) return activeTab === key;
    return location.pathname.startsWith(path);
  };

  return (
    <aside className="w-64 bg-white border-r border-slate-200/90 flex flex-col h-full shrink-0 select-none overflow-y-auto">
      {/* Top Logo & Partner Badge */}
      <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center">
            <span className="text-xl font-black tracking-tight text-slate-900 font-heading">
              Hire<span className="text-blue-600">D</span>
            </span>
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/80">
            B2B Partner
          </span>
        </div>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-4 space-y-6 text-sm">
        {/* OVERVIEW */}
        <div>
          <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Overview
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
              isCurrent('/dashboard', 'dashboard')
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <LayoutDashboard size={17} className="shrink-0 text-slate-500" />
            <span>Dashboard</span>
          </button>
        </div>

        {/* TRANSPORTATION */}
        <div>
          <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Transportation
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => navigate('/book-driver')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/book-driver', 'book-driver')
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <PlusCircle size={17} className="shrink-0 text-slate-500" />
              <span>Book a Driver</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/requests')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/requests', 'my-requests')
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <ClipboardList size={17} className="shrink-0 text-slate-500" />
                <span>My Requests</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                {myRequestsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/active-trips')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/active-trips', 'active-trips')
                  ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <Radio size={17} className={isCurrent('/active-trips', 'active-trips') ? 'text-blue-600 animate-pulse' : 'text-slate-500'} />
                <span>Active Trips</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                {activeTripsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/history')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/history', 'history')
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Clock size={17} className="shrink-0 text-slate-500" />
              <span>Trip History</span>
            </button>
          </div>
        </div>

        {/* FINANCE */}
        <div>
          <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Finance
          </div>
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
              isCurrent('/invoices', 'invoices')
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-3">
              <Receipt size={17} className="shrink-0 text-slate-500" />
              <span>Invoices</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              <CheckCircle size={10} /> Verified
            </span>
          </button>
        </div>

        {/* ORGANIZATION */}
        <div>
          <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Organization
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => navigate('/team')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/team', 'team')
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Users size={17} className="shrink-0 text-slate-500" />
              <span>Team &amp; Access</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/company-profile')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
                isCurrent('/company-profile', 'company-profile')
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Building2 size={17} className="shrink-0 text-slate-500" />
              <span>Company Profile</span>
            </button>
          </div>
        </div>

        {/* SUPPORT */}
        <div>
          <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Support
          </div>
          <button
            type="button"
            onClick={() => navigate('/support')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-medium text-xs transition-colors ${
              isCurrent('/support', 'support')
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <HelpCircle size={17} className="shrink-0 text-slate-500" />
            <span>Help &amp; Support</span>
          </button>
        </div>
      </nav>

      {/* Bottom Floating Cards */}
      <div className="p-3 space-y-2.5 border-t border-slate-100 bg-slate-50/70">
        {/* Need Help Card */}
        <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-xs flex flex-col items-center text-center">
          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-1.5">
            <Headphones size={16} />
          </div>
          <p className="text-xs font-bold text-slate-800">Need help?</p>
          <p className="text-[11px] text-slate-400 mb-2">24/7 Operations Support</p>
          <button
            type="button"
            onClick={() => alert('HireD 24/7 Support: operations@hired.co')}
            className="w-full py-1.5 px-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-[11px] font-semibold border border-slate-200 transition"
          >
            Help &amp; Support
          </button>
        </div>

        {/* Dedicated Dispatch Card */}
        <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-xs text-left">
          <div className="flex items-center gap-2 mb-0.5">
            <PhoneCall size={14} className="text-blue-600" />
            <p className="text-xs font-bold text-slate-800">Dedicated Dispatch</p>
          </div>
          <p className="text-[10px] text-slate-400 mb-1.5">24/7 Priority Line</p>
          <a
            href="tel:+918040008899"
            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1.5"
          >
            +91 80 4000 8899
          </a>
        </div>
      </div>
    </aside>
  );
};
