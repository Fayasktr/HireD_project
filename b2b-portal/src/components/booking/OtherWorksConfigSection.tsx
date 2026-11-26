import React from 'react';
import { Wrench, Plus, Trash2, ShieldCheck, Clock } from 'lucide-react';
import {
  OTHER_WORKS_WORK_TYPE_PRESETS,
  TRIP_CATEGORY_LIMITS,
  createChecklistItemId,
  type CustomChecklistItem,
} from '@/constants/tripCategories';

export interface OtherWorksConfigSectionProps {
  workType: string;
  onWorkTypeChange: (val: string) => void;
  otpRequired: boolean;
  onOtpRequiredChange: (val: boolean) => void;
  yardRuleRequired: boolean;
  onYardRuleRequiredChange: (val: boolean) => void;
  checklistItems: CustomChecklistItem[];
  onChecklistItemsChange: (items: CustomChecklistItem[]) => void;
  errors?: {
    workType?: string;
    customChecklist?: string;
  };
}

/**
 * Other Works workflow builder (FR-804, FR-824).
 * Captures Work Type, custom driver checklist items, and optional OTP / early arrival toggles.
 */
export const OtherWorksConfigSection: React.FC<OtherWorksConfigSectionProps> = ({
  workType,
  onWorkTypeChange,
  otpRequired,
  onOtpRequiredChange,
  yardRuleRequired,
  onYardRuleRequiredChange,
  checklistItems,
  onChecklistItemsChange,
  errors,
}) => {
  const canAddMoreItems = checklistItems.length < TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS;

  const handleAddChecklistItem = () => {
    if (!canAddMoreItems) return;
    onChecklistItemsChange([
      ...checklistItems,
      { id: createChecklistItemId(), label: '', required: true },
    ]);
  };

  const handleUpdateItem = (id: string, patch: Partial<CustomChecklistItem>) => {
    onChecklistItemsChange(
      checklistItems.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    onChecklistItemsChange(checklistItems.filter((item) => item.id !== id));
  };

  return (
    <section className="booking-section-card" aria-labelledby="section-other-works-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-other-works-title" className="booking-section-title">
            Other Works Configuration
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Specify the service task, custom driver checklist items, and whether OTP or early arrival is needed.
          </p>
        </div>
      </div>

      <div className="booking-section-body space-y-4">
        {/* Work Type Input & Presets */}
        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor="other-works-type-input" className="form-field-label">
              <span>WORK TYPE</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
            <span className="text-[11px] text-slate-400 font-medium">
              {workType.length} / {TRIP_CATEGORY_LIMITS.MAX_WORK_TYPE_LENGTH}
            </span>
          </div>

          <div className={`form-input-container ${errors?.workType ? 'has-error' : ''}`}>
            <Wrench size={15} className="text-[#6F2794] shrink-0" />
            <input
              id="other-works-type-input"
              type="text"
              value={workType}
              maxLength={TRIP_CATEGORY_LIMITS.MAX_WORK_TYPE_LENGTH}
              onChange={(e) => onWorkTypeChange(e.target.value)}
              placeholder="e.g., Workshop Service, RTO Inspection, Detailing..."
              className="font-medium"
            />
          </div>

          {errors?.workType && (
            <p className="field-error-message">
              <span>{errors.workType}</span>
            </p>
          )}

          <div className="flex items-center flex-wrap gap-1.5 pt-1.5">
            {OTHER_WORKS_WORK_TYPE_PRESETS.map((preset) => {
              const isActive = workType.trim().toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onWorkTypeChange(preset)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                    isActive
                      ? 'bg-[#6F2794] text-white border-[#6F2794]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Driver Checklist Builder */}
        <div className="booking-field-row-divider space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="form-field-label">CUSTOM CHECKLIST (OPTIONAL)</span>
              <p className="text-[11px] text-slate-500">
                Extra items the driver must check before finishing this task ({checklistItems.length}/{TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS}).
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddChecklistItem}
              disabled={!canAddMoreItems}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#6F2794] bg-[#F3E8FA] hover:bg-[#ebd7f7] disabled:opacity-40 cursor-pointer transition shrink-0"
            >
              <Plus size={13} />
              <span>Add Checklist Item</span>
            </button>
          </div>

          {checklistItems.length > 0 && (
            <div className="space-y-2">
              {checklistItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <input
                    type="text"
                    aria-label={`Checklist item ${idx + 1}`}
                    value={item.label}
                    maxLength={TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_LABEL_LENGTH}
                    onChange={(e) => handleUpdateItem(item.id, { label: e.target.value })}
                    placeholder={`Checklist task #${idx + 1} (e.g., Service job card photo)`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#6F2794]"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUpdateItem(item.id, { required: !item.required })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                        item.required
                          ? 'bg-purple-50 text-[#6F2794] border-[#6F2794]/30'
                          : 'bg-white text-slate-500 border-slate-200'
                      }`}
                    >
                      {item.required ? 'Required' : 'Optional'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      aria-label={`Remove checklist item ${idx + 1}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {errors?.customChecklist && (
            <p className="field-error-message">
              <span>{errors.customChecklist}</span>
            </p>
          )}
        </div>

        {/* Rule Toggles */}
        <div className="booking-field-row-divider grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:border-slate-300 transition">
            <input
              type="checkbox"
              checked={otpRequired}
              onChange={(e) => onOtpRequiredChange(e.target.checked)}
              className="mt-0.5 accent-[#6F2794] cursor-pointer"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <ShieldCheck size={14} className="text-[#6F2794] shrink-0" />
                <span>Require 6-Digit Closure OTP</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {otpRequired
                  ? 'Driver must enter a 6-digit OTP to finish this job.'
                  : 'OTP disabled — driver can close trip after photos & odometer.'}
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:border-slate-300 transition">
            <input
              type="checkbox"
              checked={yardRuleRequired}
              onChange={(e) => onYardRuleRequiredChange(e.target.checked)}
              className="mt-0.5 accent-[#6F2794] cursor-pointer"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Clock size={14} className="text-[#6F2794] shrink-0" />
                <span>30-Min Early Arrival Rule</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {yardRuleRequired
                  ? 'Driver must arrive 30 minutes before scheduled pickup.'
                  : 'Off by default for Other Works tasks (FR-824).'}
              </p>
            </div>
          </label>
        </div>
      </div>
    </section>
  );
};
