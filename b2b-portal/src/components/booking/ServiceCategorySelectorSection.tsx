import React from 'react';
import { Truck, RotateCcw, RefreshCw, Wrench, Check } from 'lucide-react';
import {
  B2B_TRIP_CATEGORIES,
  TRIP_CATEGORY_META,
  type B2BTripCategory,
} from '@/constants/tripCategories';

export interface ServiceCategorySelectorSectionProps {
  selectedCategory: B2BTripCategory;
  onSelectCategory: (category: B2BTripCategory) => void;
  disabled?: boolean;
}

const CATEGORY_ICONS: Record<B2BTripCategory, React.ReactNode> = {
  DELIVERY: <Truck size={16} />,
  RETURN: <RotateCcw size={16} />,
  VEHICLE_CHANGE: <RefreshCw size={16} />,
  OTHER_WORKS: <Wrench size={16} />,
};

/**
 * Compact Section 4.8 Trip Category selector (Delivery, Return, Vehicle Change, Other Works).
 */
export const ServiceCategorySelectorSection: React.FC<ServiceCategorySelectorSectionProps> = ({
  selectedCategory,
  onSelectCategory,
  disabled = false,
}) => {
  return (
    <section className="booking-section-card" aria-labelledby="section-trip-category-title">
      <div className="booking-section-header">
        <h2 id="section-trip-category-title" className="booking-section-title">
          Trip Category
        </h2>
      </div>

      <div className="booking-section-body">
        <div
          role="radiogroup"
          aria-label="B2B Trip Category"
          className="grid grid-cols-2 xl:grid-cols-4 gap-2.5"
        >
          {B2B_TRIP_CATEGORIES.map((categoryId) => {
            const meta = TRIP_CATEGORY_META[categoryId];
            const isSelected = selectedCategory === categoryId;

            return (
              <button
                key={categoryId}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => onSelectCategory(categoryId)}
                className={`relative text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'border-[#6F2794] bg-[#FBF8FD] ring-2 ring-[#6F2794]/15 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#6F2794] text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {CATEGORY_ICONS[categoryId]}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900 leading-tight">
                      {meta.label}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 leading-tight mt-0.5">
                      {meta.shortTag}
                    </div>
                  </div>
                </div>

                {isSelected && (
                  <span className="w-4 h-4 rounded-full bg-[#6F2794] text-white flex items-center justify-center shrink-0">
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
