import React from 'react'
import { ArrowLeftRight, Car, CheckSquare, ChevronDown, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Input } from '@/Components/Ui/Input'
import { formatVehicleLabel } from '../Utils/OrderFormatters'
import type { Order, OrderCustomChecklistItem } from '../Types'

interface OrderCategoryEditSectionProps {
  order: Order
  workType: string
  onWorkTypeChange: (val: string) => void
  otpRequired: boolean
  onOtpRequiredChange: (val: boolean) => void
  yardRuleRequired: boolean
  onYardRuleRequiredChange: (val: boolean) => void
  checklistItems: OrderCustomChecklistItem[]
  onChecklistItemsChange: (items: OrderCustomChecklistItem[]) => void
}

export const OrderCategoryEditSection: React.FC<OrderCategoryEditSectionProps> = ({
  order,
  workType,
  onWorkTypeChange,
  otpRequired,
  onOtpRequiredChange,
  yardRuleRequired,
  onYardRuleRequiredChange,
  checklistItems,
  onChecklistItemsChange,
}) => {
  const category = order.category || 'DELIVERY'

  const handleAddChecklistStep = () => {
    const nextItem: OrderCustomChecklistItem = {
      id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: '',
      type: 'checkbox',
      required: false,
    }
    onChecklistItemsChange([...checklistItems, nextItem])
  }

  const handleUpdateStep = (idx: number, patch: Partial<OrderCustomChecklistItem>) => {
    onChecklistItemsChange(
      checklistItems.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    )
  }

  const handleRemoveStep = (idx: number) => {
    onChecklistItemsChange(checklistItems.filter((_, i) => i !== idx))
  }

  if (category === 'VEHICLE_CHANGE') {
    const swapVehicle = order.secondaryVehicle
    const draft = order.draftVehicleData

    return (
      <div className="space-y-3 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-primary" />
          Vehicle Change — Swap / Return Vehicle
        </h4>

        {swapVehicle || draft ? (
          <div className="p-3.5 rounded-xl bg-page/70 border border-border grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Swap Vehicle Type</span>
              <p className="font-bold text-text mt-0.5 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-primary shrink-0" />
                {formatVehicleLabel(swapVehicle?.vehicleType || draft?.vehicleType || 'Car')}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Registration No.</span>
              <p className="font-bold font-mono text-text mt-0.5">
                {swapVehicle?.vehicleNumber || draft?.registrationNumber || 'Pending'}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Gear</span>
              <p className="font-bold text-text mt-0.5">
                {(swapVehicle?.transmission || draft?.transmission) === 'AUTOMATIC' ? 'Automatic' : 'Manual'}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Fuel</span>
              <p className="font-bold text-text mt-0.5">
                {(swapVehicle?.fuelType || draft?.fuelType)?.toUpperCase() === 'ELECTRIC'
                  ? 'Electric (EV)'
                  : swapVehicle?.fuelType || draft?.fuelType || 'Standard Fuel'}
              </p>
            </div>
            {(swapVehicle?.makeAndModel || draft?.makeAndModel) && (
              <div className="col-span-2 sm:col-span-4 pt-1 border-t border-border/60">
                <span className="text-[10px] font-medium text-text-muted uppercase">Make &amp; Model: </span>
                <span className="font-semibold text-text">
                  {swapVehicle?.makeAndModel || draft?.makeAndModel}
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-text-muted bg-page/60 border border-border rounded-xl p-3">
            No secondary swap vehicle attached to this Vehicle Change order yet.
          </p>
        )}
      </div>
    )
  }

  if (category === 'OTHER_WORKS') {
    return (
      <div className="space-y-4 pt-2 border-t border-border">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-primary" />
            Other Works &amp; Driver Checklist
          </h4>
          <button
            type="button"
            onClick={handleAddChecklistStep}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-primary bg-purple-50 hover:bg-purple-100 border border-purple-200 transition cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            Add Step
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="editWorkType" className="block text-xs font-semibold text-text mb-1.5">
              Work Type
            </label>
            <Input
              id="editWorkType"
              value={workType}
              onChange={(e) => onWorkTypeChange(e.target.value)}
              placeholder="e.g. Workshop Service, RTO Inspection"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-text cursor-pointer">
              <input
                type="checkbox"
                checked={otpRequired}
                onChange={(e) => onOtpRequiredChange(e.target.checked)}
                className="accent-[#6F2794] w-4 h-4 cursor-pointer"
              />
              Require 6-Digit Closure OTP
            </label>
          </div>
        </div>

        {checklistItems.length > 0 ? (
          <div className="space-y-2">
            {checklistItems.map((item, idx) => (
              <div
                key={item.id || `step-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border border-border bg-page/60"
              >
                <div className="relative w-full sm:w-28 shrink-0">
                  <select
                    aria-label={`Checklist step ${idx + 1} type`}
                    value={(item.type || 'checkbox').toLowerCase()}
                    onChange={(e) =>
                      handleUpdateStep(idx, {
                        type: e.target.value as OrderCustomChecklistItem['type'],
                      })
                    }
                    className="w-full h-9 pl-3 pr-8 appearance-none rounded-lg border border-border bg-surface text-xs font-semibold text-text cursor-pointer"
                  >
                    <option value="checkbox">Checkbox</option>
                    <option value="photo">Photo</option>
                    <option value="number">Number</option>
                    <option value="text">Text</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <Input
                  value={item.label}
                  onChange={(e) => handleUpdateStep(idx, { label: e.target.value })}
                  placeholder={`Step ${idx + 1} instruction`}
                  className="flex-1 min-w-0 h-9 text-xs"
                />
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.required)}
                      onChange={(e) => handleUpdateStep(idx, { required: e.target.checked })}
                      className="accent-[#6F2794] cursor-pointer"
                    />
                    Required
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveStep(idx)}
                    aria-label={`Remove checklist step ${idx + 1}`}
                    className="p-1.5 rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted bg-page/60 border border-border rounded-xl p-3">
            No custom checklist steps configured. Click &ldquo;Add Step&rdquo; to add one.
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3 pt-2 border-t border-border">
      <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-primary" />
        {category === 'RETURN' ? 'Return Rules' : 'Delivery Rules'}
      </h4>
      <div className="flex flex-wrap items-center gap-6">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-text cursor-pointer">
          <input
            type="checkbox"
            checked={otpRequired}
            onChange={(e) => onOtpRequiredChange(e.target.checked)}
            className="accent-[#6F2794] w-4 h-4 cursor-pointer"
          />
          Require Closure OTP
        </label>
        {category === 'RETURN' && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-text cursor-pointer">
            <input
              type="checkbox"
              checked={yardRuleRequired}
              onChange={(e) => onYardRuleRequiredChange(e.target.checked)}
              className="accent-[#6F2794] w-4 h-4 cursor-pointer"
            />
            Yard Rule Required
          </label>
        )}
      </div>
    </div>
  )
}
