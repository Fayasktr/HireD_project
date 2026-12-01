import React, { useState } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Calendar,
  Car,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Drawer } from '@/Components/Ui/Drawer'
import { Select } from '@/Components/Ui/Select'
import { STATUS_OPTIONS, VEHICLE_OPTIONS } from '../Constants/FilterOptions'

export interface DriverDirectoryFilterValues {
  status: string
  vehicleType: string
  availableDate: string
}

export interface DriverDirectoryFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverDirectoryFilterValues
  onApply: (filters: DriverDirectoryFilterValues) => void
  onReset: () => void
}

export const DriverDirectoryFilterDrawer: React.FC<DriverDirectoryFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  const [draftStatus, setDraftStatus] = useState<string>(filters.status || 'ALL')
  const [draftVehicleType, setDraftVehicleType] = useState<string>(filters.vehicleType || 'ALL')
  const [draftAvailableDate, setDraftAvailableDate] = useState<string>(filters.availableDate || '')
  const [wasOpen, setWasOpen] = useState(isOpen)

  if (isOpen && !wasOpen) {
    setWasOpen(true)
    setDraftStatus(filters.status || 'ALL')
    setDraftVehicleType(filters.vehicleType || 'ALL')
    setDraftAvailableDate(filters.availableDate || '')
  } else if (!isOpen && wasOpen) {
    setWasOpen(false)
  }

  const hasActiveFilters =
    draftStatus !== 'ALL' || draftVehicleType !== 'ALL' || Boolean(draftAvailableDate)

  const handleApply = () => {
    onApply({
      status: draftStatus,
      vehicleType: draftVehicleType,
      availableDate: draftAvailableDate,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftStatus('ALL')
    setDraftVehicleType('ALL')
    setDraftAvailableDate('')
    onReset()
    onClose()
  }

  return (
    <Drawer isOpen={isOpen} onClose={onClose} ariaLabel="Filter Fleet" widthClassName="w-full sm:w-[440px]">
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F3E8FF] border border-[#E9D5FF] flex items-center justify-center text-[#7E22CE]">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Filter Fleet</h3>
                <p className="text-[11px] text-slate-500">
                  Filter drivers by status, vehicle type, and date
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close filter drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body Form */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
            {/* 1. Driver Fleet Status */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                Fleet Status
              </label>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2" role="group" aria-label="Fleet Status">
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = draftStatus === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftStatus(opt.value)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-surface border-border text-text hover:bg-page hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              <p className="text-[11px] text-slate-500">
                {STATUS_OPTIONS.find((opt) => opt.value === draftStatus)?.description}
              </p>
            </div>

            {/* 2. Vehicle Type */}
            <div className="space-y-2">
              <label
                htmlFor="filter-vehicle-type-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Car className="w-3.5 h-3.5 text-primary" />
                Vehicle Type
              </label>

              <Select
                id="filter-vehicle-type-select"
                value={draftVehicleType}
                onChange={(val) => setDraftVehicleType(val)}
                options={VEHICLE_OPTIONS}
                placeholder="Select Vehicle Type"
                size="md"
              />
            </div>

            {/* 3. Availability Date */}
            <div className="space-y-2">
              <label
                htmlFor="filter-available-date-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Available on Date
              </label>

              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-available-date-input"
                  type="date"
                  value={draftAvailableDate}
                  onChange={(e) => setDraftAvailableDate(e.target.value)}
                  aria-label="Filter by available date"
                  title="Select date to see available drivers"
                  className="w-full bg-surface border border-border rounded-xl pl-9 pr-9 py-2.5 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                />
                {draftAvailableDate && (
                  <button
                    type="button"
                    onClick={() => setDraftAvailableDate('')}
                    title="Clear date"
                    aria-label="Clear date filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-500">
                Filters for drivers on duty without trip assignments on this date
              </p>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-3.5 sm:p-5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetInternal}
              disabled={!hasActiveFilters}
              className="text-xs font-semibold cursor-pointer px-2 sm:px-3"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>

            <Button
              size="sm"
              onClick={handleApply}
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-xs px-3 sm:px-4"
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              Apply Filters
            </Button>
          </div>
    </Drawer>
  )
}

