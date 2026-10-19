import React from 'react';
import {
  Search,
  Bell,
  HelpCircle,
  ChevronRight,
} from 'lucide-react';

interface TopbarProps {
  breadcrumbs?: string[];
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  companyName?: string;
  userRole?: string;
}

export const PortalTopbar: React.FC<TopbarProps> = ({
  breadcrumbs = ['Dashboard', 'Transportation', 'Active Trips'],
  searchQuery = '',
  onSearchChange,
  companyName = 'ABC Technologies',
  userRole = 'Transport Admin',
}) => {
  return (
    <header className="h-16 px-6 bg-white border-b border-slate-200/90 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 min-w-max">
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={crumb}>
              {idx > 0 && <ChevronRight size={13} className="text-slate-400" />}
              <span className={isLast ? 'font-semibold text-slate-900' : 'hover:text-slate-700 cursor-pointer'}>
                {crumb}
              </span>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Center: Global Search Bar */}
      <div className="flex-1 max-w-xl mx-auto">
        <div className="relative flex items-center w-full">
          <Search size={15} className="absolute left-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by Trip ID, Driver, Vehicle, Destination..."
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full pl-10 pr-12 py-2 text-xs bg-slate-50/80 border border-slate-200 rounded-xl placeholder:text-slate-400 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
          <kbd className="absolute right-3 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-white border border-slate-200 rounded">
            ⌘ K
          </kbd>
        </div>
      </div>

      {/* Right: Actions & User Info */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          aria-label="Help"
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition"
        >
          <HelpCircle size={18} />
        </button>

        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition relative"
          >
            <Bell size={18} />
            <span className="absolute 1 top-1 right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
              3
            </span>
          </button>
        </div>

        {/* Profile Avatar Pill */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
            {companyName.charAt(0) || 'A'}
          </div>
          <div className="text-left hidden sm:block leading-tight">
            <p className="text-xs font-bold text-slate-800">{companyName}</p>
            <p className="text-[10px] text-slate-400">{userRole}</p>
          </div>
        </div>
      </div>
    </header>
  );
};
