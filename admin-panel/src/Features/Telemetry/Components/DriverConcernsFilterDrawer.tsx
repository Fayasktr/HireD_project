import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  AlertTriangle,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Layers,
  UserCheck,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { ConcernType, ConcernStatus, ConcernsSummary } from '../Types'

export interface DriverConcernsFilterValues {
  concernType: 'ALL' | ConcernType
  decisionStatus: 'ALL' | ConcernStatus
}

export interface DriverConcernsFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverConcernsFilterValues
  summary?: ConcernsSummary
  onApply: (filters: DriverConcernsFilterValues) => void
  onReset: () => void
}

const CATEGORY_OPTIONS: Array<{
  id: 'ALL' | ConcernType
  label: string
  desc: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
}> = [
  {
    id: 'ALL',
    label: 'All Concerns',
    desc: 'View all driver concerns and operational incidents',
    icon: Layers,
    iconColor: 'text-text-muted',
  },
  {
    id: 'EMERGENCY',
    label: 'Emergency Incidents',
    desc: 'On-road breakdowns, accidents & medical emergencies',
    icon: AlertTriangle,
    iconColor: 'text-rose-500',
  },
  {
    id: 'PRE_TRIP',
    label: 'Scheduled Trip / Leave',
    desc: 'Pre-trip reassignment requests & scheduled leaves',
    icon: Calendar,
    iconColor: 'text-indigo-500',
  },
]

const STATUS_OPTIONS: Array<{
  id: 'ALL' | ConcernStatus
  label: string
  desc: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}> = [
  {
    id: 'ALL',
    label: 'All Statuses',
    desc: 'Show all historical and active concerns',
    icon: Layers,
    color: 'text-text-muted bg-surface border-border',
  },
  {
    id: 'PENDING_REVIEW',
    label: 'Pending Review',
    desc: 'Awaiting operational action & dispatch decision',
    icon: Clock,
    color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
  },
  {
    id: 'APPROVED',
    label: 'Approved',
    desc: 'Relief dispatched or leave approved',
    icon: CheckCircle2,
    color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    id: 'REJECTED',
    label: 'Rejected',
    desc: 'Declined with mandatory operational reason',
    icon: XCircle,
    color: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
  },
  {
    id: 'CLOSED_BY_ADMIN',
    label: 'Closed / Reassigned',
    desc: 'Relief driver reassigned or trip closed by operations',
    icon: UserCheck,
    color: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
  },
]

export const DriverConcernsFilterDrawer: React.FC<DriverConcernsFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  summary,
  onApply,
  onReset,
}) => {
  const [draftType, setDraftType] = useState<'ALL' | ConcernType>(filters.concernType)
  const [draftStatus, setDraftStatus] = useState<'ALL' | ConcernStatus>(filters.decisionStatus)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen)
    if (isOpen) {
      setDraftType(filters.concernType)
      setDraftStatus(filters.decisionStatus)
    }
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleApply = () => {
    onApply({
      concernType: draftType,
      decisionStatus: draftStatus,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftType('ALL')
    setDraftStatus('ALL')
    onReset()
    onClose()
  }

  const getCategoryCount = (id: 'ALL' | ConcernType) => {
    if (!summary) return null
    if (id === 'ALL') return summary.totalConcerns
    if (id === 'EMERGENCY') return summary.emergencyCount
    if (id === 'PRE_TRIP') return summary.preTripCount
    return null
  }

  const getStatusCount = (id: 'ALL' | ConcernStatus) => {
    if (!summary) return null
    if (id === 'PENDING_REVIEW') return summary.pendingCount
    if (id === 'APPROVED') return summary.approvedCount
    if (id === 'REJECTED') return summary.rejectedCount
    if (id === 'ALL') return summary.totalConcerns
    return null
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden font-sans"
      role="dialog"
      aria-modal="true"
      data-testid="driver-concerns-filter-drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-surface border-l border-border shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-text">Filter Concerns</h2>
                <p className="text-xs text-text-muted">
                  Refine by incident category and review status
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
              aria-label="Close filter drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* 1. Category Options */}
            <div>
              <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
                Concern Category
              </label>
              <div className="space-y-2">
                {CATEGORY_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const isSelected = draftType === opt.id
                  const count = getCategoryCount(opt.id)

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftType(opt.id)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/20 shadow-xs'
                          : 'border-border bg-page hover:border-border-hover hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            isSelected ? 'bg-primary/10' : 'bg-surface'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-primary' : opt.iconColor}`} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-text">{opt.label}</div>
                          <div className="text-[11px] text-text-muted">{opt.desc}</div>
                        </div>
                      </div>
                      {count !== null && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 ml-2 ${
                            isSelected
                              ? 'bg-primary text-white'
                              : 'bg-surface text-text-muted border border-border'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. Status Options */}
            <div>
              <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
                Review Decision Status
              </label>
              <div className="space-y-2">
                {STATUS_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const isSelected = draftStatus === opt.id
                  const count = getStatusCount(opt.id)

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftStatus(opt.id)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/20 shadow-xs'
                          : 'border-border bg-page hover:border-border-hover hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center border ${opt.color}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-text">{opt.label}</div>
                          <div className="text-[11px] text-text-muted">{opt.desc}</div>
                        </div>
                      </div>
                      {count !== null && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 ml-2 ${
                            isSelected
                              ? 'bg-primary text-white'
                              : 'bg-surface text-text-muted border border-border'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="p-6 border-t border-border bg-page/50 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetInternal}
              className="flex items-center gap-2 text-xs font-semibold cursor-pointer h-10 px-4 rounded-xl border-border hover:bg-page"
            >
              <RotateCcw className="w-4 h-4 text-text-muted" />
              <span>Reset All</span>
            </Button>
            <Button
              type="button"
              onClick={handleApply}
              className="flex-1 flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white"
            >
              <Check className="w-4 h-4" />
              <span>Apply Filters</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
