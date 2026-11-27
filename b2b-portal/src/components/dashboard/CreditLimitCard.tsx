import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CreditCard, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCompanyCreditStatus } from '../../hooks/useRateCard';
import { ROUTES } from '../../routes/paths';

export interface CreditLimitCardProps {
  compact?: boolean;
}

function formatInr(value: number): string {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export const CreditLimitCard: React.FC<CreditLimitCardProps> = ({ compact = false }) => {
  const { data: credit, isLoading, isError, refetch } = useCompanyCreditStatus();

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse">
        <div className="h-4 w-40 bg-slate-200 rounded mb-3" />
        <div className="h-2.5 w-full bg-slate-100 rounded mb-4" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !credit) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 text-xs text-slate-600">
        <span>Unable to load revolving credit status right now.</span>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
        >
          <RefreshCw size={12} />
          Retry
        </button>
      </div>
    );
  }

  const hasConfiguredLimit = credit.creditLimit > 0;
  const totalExposure = Math.max(credit.usedCredit + credit.reservedCredit, 0);
  const rawPct = hasConfiguredLimit ? (totalExposure / credit.creditLimit) * 100 : 0;
  // Floor to 1 decimal place so e.g. 99.99% never displays as "100% Utilized" while credit remains
  const utilizationPct = Math.min(Math.max(Math.floor(rawPct * 10) / 10, 0), 100);
  const utilizationLabel = Number.isInteger(utilizationPct)
    ? String(utilizationPct)
    : utilizationPct.toFixed(1);

  const isExceeded = hasConfiguredLimit && (credit.isCreditExceeded || credit.availableCredit <= 0);
  const isHighUsage = hasConfiguredLimit && !isExceeded && rawPct >= 75;

  const barColorClass = isExceeded
    ? 'bg-rose-500'
    : isHighUsage
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  return (
    <section
      aria-label="Revolving Credit Status"
      className={`bg-white rounded-2xl border border-slate-200 shadow-sm ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#F3E8FA] text-[#6F2794] flex items-center justify-center shrink-0">
            <CreditCard size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Revolving Credit Limit</h3>
            <p className="text-xs text-slate-500">
              Includes unpaid statements, completed unbilled trips, and active orders
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasConfiguredLimit ? (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                isExceeded
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : isHighUsage
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {isExceeded ? (
                <>
                  <AlertTriangle size={12} />
                  Limit Reached
                </>
              ) : isHighUsage ? (
                <>
                  <AlertTriangle size={12} />
                  {utilizationLabel}% Utilized
                </>
              ) : (
                <>
                  <ShieldCheck size={12} />
                  {utilizationLabel}% Utilized
                </>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
              No credit limit configured
            </span>
          )}
          <Link
            to={`${ROUTES.INVOICES}?tab=ledger`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-[#6F2794] bg-[#FBF8FD] hover:bg-[#F3E8FA] border border-[#E9D5F5] transition-colors"
          >
            <span>View Ledger</span>
            <ArrowRight size={11} />
          </Link>
        </div>
      </div>

      {/* Progress Bar (only when limit > 0) */}
      {hasConfiguredLimit && (
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4" role="progressbar" aria-valuenow={utilizationPct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={`h-full transition-all duration-300 ${barColorClass}`}
            style={{ width: `${utilizationPct}%` }}
          />
        </div>
      )}

      {/* 4 Credit Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] font-medium text-slate-500">Credit Limit</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            {hasConfiguredLimit ? formatInr(credit.creditLimit) : 'Not Set'}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] font-medium text-slate-500">Used Credit</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            {formatInr(credit.usedCredit)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] font-medium text-slate-500">Reserved (In-Flight)</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            {formatInr(credit.reservedCredit)}
          </div>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            isExceeded
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-emerald-50/60 border-emerald-200/80'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-600">Available Credit</div>
          <div
            className={`text-base font-bold mt-0.5 ${
              isExceeded ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {hasConfiguredLimit ? formatInr(Math.max(credit.availableCredit, 0)) : '—'}
          </div>
        </div>
      </div>

      {/* Warning banner when limit reached/exceeded */}
      {isExceeded && (
        <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          <span>
            Your available credit is exhausted. New trip requests can still be submitted, but will be
            placed on <strong>Credit Hold</strong> for HireD Admin approval until outstanding dues are settled.
          </span>
        </div>
      )}
    </section>
  );
};
