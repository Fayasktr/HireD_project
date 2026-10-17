import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Car,
  TrendingUp,
  Clock,
  ShieldCheck,
  LogOut,
  MapPin,
  ArrowRight,
  UserCheck,
  Building2,
  CheckCircle,
} from 'lucide-react';
import { HeaderLogo } from '../components/HeaderLogo';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';

const CURRENT_YEAR = new Date().getFullYear();

export const CompanyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  // Step 3: Fetch active company profile via /api/v1/company/auth/me
  const profileQuery = useQuery({
    queryKey: ['companyProfile', accessToken],
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: 1,
  });

  const activeCompany = profileQuery.data?.data || company;
  const companyName = activeCompany?.companyName || user?.companyName || 'HireD Enterprise Partner';
  const companyEmail = activeCompany?.contactEmail || user?.email || 'partner@example.com';
  const isCompanyActive = activeCompany?.isActive ?? true;

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <HeaderLogo />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">
            <Building2 size={12} />
            <span>{companyName}</span>
          </span>
          {isCompanyActive && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100">
              <CheckCircle size={10} /> Active Partner
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden md:block">
            <p className="text-sm font-semibold text-slate-900">{companyName}</p>
            <p className="text-xs text-slate-500">{companyEmail}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="text-xs px-3 py-1.5 h-9"
            rightIcon={<LogOut size={14} />}
            onClick={handleSignOut}
          >
            Sign Out
          </Button>
        </div>
      </header>

      {/* Main Forward Dashboard Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10 max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-sm rounded-full text-xs font-medium text-white mb-1">
              <ShieldCheck size={14} />
              <span>HireD Enterprise Partner Session • {companyName}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome to Company Operations
            </h1>
            <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
              Your real-time operations command center for {companyName}. Track corporate drop-offs, assign drivers, and monitor live transit routes seamlessly.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => alert('Dispatching real-time corporate route coordination.')}
                className="inline-flex items-center gap-2 bg-white text-indigo-600 hover:bg-slate-100 text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
              >
                <span>Live Route Monitor</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 bg-indigo-700/60 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl border border-white/20 transition"
              >
                <span>Switch Company Account</span>
              </button>
            </div>
          </div>
        </div>

        {/* Operational Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Car size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Active Fleet Trips</p>
              <p className="text-2xl font-extrabold text-slate-900">48</p>
              <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                <TrendingUp size={12} /> +12% from yesterday
              </span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <UserCheck size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Assigned Drivers</p>
              <p className="text-2xl font-extrabold text-slate-900">32</p>
              <span className="text-[11px] text-indigo-600 font-semibold">96% on-time dispatch</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <MapPin size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Transit Milestones</p>
              <p className="text-2xl font-extrabold text-slate-900">140</p>
              <span className="text-[11px] text-slate-500">Completed today</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Avg. Pickup Wait</p>
              <p className="text-2xl font-extrabold text-slate-900">4.2m</p>
              <span className="text-[11px] text-emerald-600 font-semibold">-0.8m improvement</span>
            </div>
          </div>
        </div>

        {/* Live Operations Overview */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Real-Time Corporate Dispatches</h2>
              <p className="text-xs text-slate-500">Active drop-offs and partner company fleet status</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full w-fit">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Feed Connected
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="text-xs text-slate-400 bg-slate-50 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 rounded-l-lg">Trip ID</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 rounded-r-lg">ETA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4 font-mono font-medium text-indigo-600 text-xs">#HRD-9402</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">Tech Park → Airport Terminal 2</td>
                  <td className="py-3.5 px-4">Dev Sharma</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                      In Transit
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">14 mins</td>
                </tr>
                <tr className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4 font-mono font-medium text-indigo-600 text-xs">#HRD-9398</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">Cyber City → Central Station</td>
                  <td className="py-3.5 px-4">Anil Kumar</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                      Boarding
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">5 mins</td>
                </tr>
                <tr className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4 font-mono font-medium text-indigo-600 text-xs">#HRD-9385</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">North Campus → Business Bay</td>
                  <td className="py-3.5 px-4">Priya Menon</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                      In Transit
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">22 mins</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400 bg-white">
        Hire-D Company Operations Portal &copy; {CURRENT_YEAR} &middot; All Rights Reserved
      </footer>
    </div>
  );
};

export default CompanyDashboardPage;
