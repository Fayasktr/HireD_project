import React, { useState } from 'react';
import { FileText, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { CreditLimitCard } from '../components/dashboard/CreditLimitCard';
import { PriceChartTable } from '../components/rate-card/PriceChartTable';
import { useCompanyProfile } from '../hooks/useCompanyProfile';
import { useLogout } from '../hooks/useLogout';
import { useCompanyRateCard } from '../hooks/useRateCard';
import '../components/dashboard/dashboard.css';

export const RateCardPage: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { companyName, userRole } = useCompanyProfile();
  const { logout: handleSignOut } = useLogout();
  const { data: rateCard, isLoading, isError, error, refetch } = useCompanyRateCard();

  return (
    <div className="dashboard-layout">
      <DashboardSidebar
        activeTab="rate-card"
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="dashboard-main-wrapper">
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          title="Rate Card"
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
          onOpenHelp={() => {}}
          onSignOut={handleSignOut}
        />

        <main className="dashboard-content space-y-6">
          {/* Revolving Credit Limit Overview */}
          <CreditLimitCard />

          {/* Active Client Price Chart */}
          {isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-8 h-8 text-[#6F2794] animate-spin mb-3" />
              <p className="text-sm font-semibold text-slate-800">Loading your rate card...</p>
              <p className="text-xs text-slate-400 mt-1">Fetching contracted distance slabs</p>
            </div>
          ) : isError ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
              <AlertCircle className="w-8 h-8 text-rose-500 mb-2" />
              <p className="text-sm font-bold text-rose-900">Unable to load rate card</p>
              <p className="text-xs text-rose-700 mt-1 mb-4">
                {(error as Error)?.message || 'Please check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-rose-700 border border-rose-300 hover:bg-rose-50 cursor-pointer"
              >
                <RefreshCw size={13} />
                Retry
              </button>
            </div>
          ) : !rateCard ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                <FileText size={22} />
              </div>
              <h2 className="text-base font-bold text-slate-900">No Active Rate Card Published</h2>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Your company tariff has not been configured yet. Please contact HireD Operations or
                Accounts for your applicable rate chart.
              </p>
            </div>
          ) : (
            <PriceChartTable rateCard={rateCard} />
          )}
        </main>
      </div>
    </div>
  );
};
