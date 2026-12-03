import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Wrench, ShieldCheck, Clock, ListChecks, Plus, Trash2, ChevronDown } from 'lucide-react';
import {
  OTHER_WORKS_WORK_TYPE_PRESETS,
  TRIP_CATEGORY_LIMITS,
  createChecklistItemId,
  type ChecklistStepType,
  type CustomChecklistItem,
} from '@/constants/tripCategories';
import { fetchCompanyWorkTypeTemplates, type WorkTypeTemplate } from '@/services/workTypeTemplateService';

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
 * Other Works selector (FR-804, FR-824).
 * Company selects the Work Type; checklists and rules are configured by Operations Admin.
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
  const { data: adminTemplates = [] } = useQuery<WorkTypeTemplate[]>({
    queryKey: ['company-work-type-templates'],
    queryFn: fetchCompanyWorkTypeTemplates,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const matchedTemplate = React.useMemo(
    () => adminTemplates.find((t) => t.name.toLowerCase() === workType.trim().toLowerCase()) ?? null,
    [adminTemplates, workType],
  );

  const presetNames = React.useMemo(() => {
    if (adminTemplates.length > 0) {
      return adminTemplates.map((t) => t.name);
    }
    return [...OTHER_WORKS_WORK_TYPE_PRESETS];
  }, [adminTemplates]);

  const handleSelectWorkType = (name: string) => {
    onWorkTypeChange(name);
    const tpl = adminTemplates.find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
    if (tpl) {
      onOtpRequiredChange(tpl.otpRequired);
      onYardRuleRequiredChange(tpl.yardRuleRequired);
      onChecklistItemsChange(tpl.checklistItems.map((item) => ({ ...item })));
    }
  };

  const handleTogglePreset = (preset: string) => {
    const isActive = workType.trim().toLowerCase() === preset.toLowerCase();
    if (isActive) {
      onWorkTypeChange('');
      return;
    }
    handleSelectWorkType(preset);
  };

  const handleAddStep = () => {
    if (checklistItems.length >= TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS) return;
    onChecklistItemsChange([
      ...checklistItems,
      { id: createChecklistItemId(), label: '', type: 'checkbox', required: true },
    ]);
  };

  const handleUpdateStep = (id: string, patch: Partial<CustomChecklistItem>) => {
    onChecklistItemsChange(
      checklistItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleRemoveStep = (id: string) => {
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
            Optionally choose a work type preset or add custom driver checklist steps.
          </p>
        </div>
      </div>

      <div className="booking-section-body space-y-4">
        {/* Work Type Input & Presets */}
        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor="other-works-type-input" className="form-field-label">
              <span>WORK TYPE</span>
              <span className="text-slate-400 ml-1 font-normal normal-case">(Optional)</span>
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
              onChange={(e) => handleSelectWorkType(e.target.value)}
              placeholder="Optional — e.g., Workshop Service, RTO Inspection, Detailing..."
              className="font-medium"
            />
          </div>

          {errors?.workType && (
            <p className="field-error-message">
              <span>{errors.workType}</span>
            </p>
          )}

          <div className="flex items-center flex-wrap gap-1.5 pt-1.5">
            {presetNames.map((preset) => {
              const isActive = workType.trim().toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleTogglePreset(preset)}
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

        {/* Driver Checklist Steps */}
        <div className="booking-field-row-divider space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ListChecks size={14} className="text-[#6F2794] shrink-0" />
              <span className="form-field-label">
                {matchedTemplate ? 'DRIVER CHECKLIST STEPS (CUSTOMIZABLE)' : 'CUSTOM DRIVER CHECKLIST STEPS (OPTIONAL)'}
              </span>
            </div>
            {checklistItems.length < TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_ITEMS && (
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#6F2794] bg-purple-50 hover:bg-purple-100 border border-purple-200 transition cursor-pointer"
              >
                <Plus size={12} />
                Add Step
              </button>
            )}
          </div>

          {checklistItems.length > 0 && (
            <div className="space-y-2">
              {checklistItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 w-full min-w-0"
                >
                  <div className="relative w-full sm:w-32 shrink-0">
                    <select
                      aria-label={`Step ${idx + 1} type`}
                      value={item.type ?? 'checkbox'}
                      onChange={(e) =>
                        handleUpdateStep(item.id, { type: e.target.value as ChecklistStepType })
                      }
                      className="w-full h-9 pl-3 pr-8 appearance-none rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 truncate cursor-pointer"
                    >
                      <option value="checkbox">Checkbox</option>
                      <option value="photo">Photo (driver captures at trip start)</option>
                      <option value="number">Number</option>
                      <option value="text">Text</option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.label}
                    maxLength={TRIP_CATEGORY_LIMITS.MAX_CHECKLIST_LABEL_LENGTH}
                    onChange={(e) => handleUpdateStep(item.id, { label: e.target.value })}
                    placeholder={`Step ${idx + 1} instruction (e.g., Upload fuel bill)`}
                    className="w-full min-w-0 flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                  />
                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.required}
                        onChange={(e) => handleUpdateStep(item.id, { required: e.target.checked })}
                        className="accent-[#6F2794] cursor-pointer"
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(item.id)}
                      aria-label={`Remove step ${idx + 1}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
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
