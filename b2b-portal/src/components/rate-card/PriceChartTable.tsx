import React from 'react';
import { Calendar, Info, ShieldCheck, Tag } from 'lucide-react';
import type { ClientPricingMode, ClientRateCard, RateCardBand } from '../../services/rateCardService';

export interface PriceChartTableProps {
  rateCard: ClientRateCard;
}

const PRICING_MODE_META: Record<ClientPricingMode, { label: string; description: string }> = {
  EXCESS_KM: {
    label: 'Slab + Excess Km',
    description: 'Base fare for the matched distance slab plus per-km rate beyond the slab start.',
  },
  PROGRESSIVE: {
    label: 'Progressive Tiered',
    description: 'Cumulative calculation across each traversed distance slab.',
  },
  TOTAL_KM: {
    label: 'Base + Total Km',
    description: 'Matched slab base fare plus total trip distance multiplied by slab per-km rate.',
  },
};

function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function formatEffectiveDateIst(isoDate: string | null): string {
  if (!isoDate) return 'Active Now';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Active Now';
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDistanceRange(band: RateCardBand): string {
  if (band.maxDistanceKm === null || band.maxDistanceKm === undefined) {
    return `${band.minDistanceKm} km & above`;
  }
  return `${band.minDistanceKm} – <${band.maxDistanceKm} km`;
}

function formatRateCell(band: RateCardBand, pricingMode: ClientPricingMode): string {
  if (band.ratePerKm === 0) return 'Flat Rate';
  if (pricingMode === 'EXCESS_KM') {
    return `${formatCurrency(band.ratePerKm)} / km above ${band.minDistanceKm} km`;
  }
  return `${formatCurrency(band.ratePerKm)} / km`;
}

export const PriceChartTable: React.FC<PriceChartTableProps> = ({ rateCard }) => {
  const modeMeta = PRICING_MODE_META[rateCard.pricingMode] ?? PRICING_MODE_META.EXCESS_KM;
  const sortedBands = [...rateCard.bands].sort((a, b) => a.minDistanceKm - b.minDistanceKm);
  const isCustom = rateCard.source === 'COMPANY_CUSTOM';

  return (
    <section
      aria-label="Active Client Price Chart"
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">{rateCard.name}</h2>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                isCustom
                  ? 'bg-[#F3E8FA] text-[#6F2794] border-[#E9D5FF]'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Tag size={12} />
              {isCustom ? 'Custom Company Rate' : 'Standard Global Rate'}
            </span>
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
              title={modeMeta.description}
            >
              {modeMeta.label}
            </span>
          </div>
          <p className="text-xs text-slate-500">{modeMeta.description}</p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 shrink-0">
          <Calendar size={14} className="text-[#6F2794]" />
          <div>
            <span className="text-slate-400 mr-1">Effective:</span>
            <span className="font-semibold text-slate-800">
              {formatEffectiveDateIst(rateCard.effectiveFrom)}
            </span>
          </div>
        </div>
      </div>

      {/* Distance Bands Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-5">Distance Range</th>
              <th className="py-3 px-5">Base Fare</th>
              <th className="py-3 px-5">Per-Km Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {sortedBands.map((band) => (
              <tr key={band.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-5 font-semibold text-slate-900">
                  {formatDistanceRange(band)}
                </td>
                <td className="py-3.5 px-5 font-semibold text-slate-800">
                  {formatCurrency(band.baseFare)}
                </td>
                <td className="py-3.5 px-5 text-slate-700">
                  {band.ratePerKm === 0 ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Flat Rate
                    </span>
                  ) : (
                    <span className="font-medium">{formatRateCell(band, rateCard.pricingMode)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Billing Policy Footer */}
      <div className="p-4 sm:px-6 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-start sm:items-center gap-2">
          <Info size={14} className="text-[#6F2794] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            Final trip billing uses <strong>verified odometer distance</strong> (Ending − Starting).
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-700 font-medium shrink-0">
          <ShieldCheck size={14} />
          <span>24/7 flat corporate tariff — no night surcharges</span>
        </div>
      </div>
    </section>
  );
};
