import React from 'react'
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  Phone,
  MapPin,
} from 'lucide-react'
import { Badge } from '@/Components/Ui/Badge'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import type { Driver, DriverVerificationStage } from '../Types'
import { getDriverVerificationStage } from '../Types'

interface DriverLeadsKanbanProps {
  drivers: Driver[]
  isLoading: boolean
  onSelectDriver: (driver: Driver) => void
}

interface ColumnConfig {
  stage: DriverVerificationStage | 'VERIFIED_OR_REJECTED'
  label: string
  sublabel: string
  headerBg: string
  borderColor: string
  icon: React.ReactNode
}

const KANBAN_COLUMNS: ColumnConfig[] = [
  {
    stage: 'SUBMITTED',
    label: 'Submitted',
    sublabel: 'New registrations',
    headerBg: 'bg-slate-50 text-slate-700',
    borderColor: 'border-slate-200',
    icon: <FileText className="w-4 h-4 text-slate-500" />,
  },
  {
    stage: 'UNDER_REVIEW',
    label: 'Under Review',
    sublabel: 'KYC in progress',
    headerBg: 'bg-amber-50 text-amber-700',
    borderColor: 'border-amber-200',
    icon: <Clock className="w-4 h-4 text-amber-500" />,
  },
  {
    stage: 'VERIFIED_OR_REJECTED',
    label: 'Verified / Corrections',
    sublabel: 'Inspection outcomes',
    headerBg: 'bg-indigo-50 text-indigo-700',
    borderColor: 'border-indigo-200',
    icon: <AlertCircle className="w-4 h-4 text-indigo-500" />,
  },
  {
    stage: 'APPROVED',
    label: 'Approved',
    sublabel: 'Ready for activation',
    headerBg: 'bg-purple-50 text-purple-700',
    borderColor: 'border-purple-200',
    icon: <ShieldCheck className="w-4 h-4 text-purple-500" />,
  },
  {
    stage: 'ACTIVE',
    label: 'Active',
    sublabel: 'Fleet operational',
    headerBg: 'bg-emerald-50 text-emerald-700',
    borderColor: 'border-emerald-200',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
  },
]

export const DriverLeadsKanban: React.FC<DriverLeadsKanbanProps> = ({
  drivers,
  isLoading,
  onSelectDriver,
}) => {
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

  if (isLoading) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-text-muted font-medium">Loading pipeline...</p>
      </div>
    )
  }

  // Group drivers into kanban columns
  const columnData = KANBAN_COLUMNS.map((col) => {
    const items = drivers.filter((driver) => {
      const stage = getDriverVerificationStage(driver)
      if (col.stage === 'VERIFIED_OR_REJECTED') {
        return stage === 'VERIFIED' || stage === 'REJECTED'
      }
      return stage === col.stage
    })
    return {
      ...col,
      items,
    }
  })

  return (
    <div data-testid="onboarding-list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 items-start">
      {columnData.map((column) => (
        <div
          key={column.label}
          data-testid={`kanban-column-${column.label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
          className="flex flex-col bg-slate-50/70 border border-border rounded-2xl p-3 min-h-[480px]"
        >
          {/* Column Header */}
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className={`p-1.5 rounded-lg border ${column.borderColor} ${column.headerBg}`}>
                {column.icon}
              </div>
              <div>
                <h4 className="text-xs font-bold text-text">{column.label}</h4>
                <p className="text-[10px] text-text-muted leading-tight">{column.sublabel}</p>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-border text-text shadow-2xs">
              {column.items.length}
            </span>
          </div>

          {/* Cards List */}
          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[620px] pr-0.5">
            {column.items.length === 0 ? (
              <div className="h-32 flex flex-col items-center justify-center border border-dashed border-border rounded-xl text-center p-3 text-text-muted">
                <p className="text-[11px] italic">No leads in this stage</p>
              </div>
            ) : (
              column.items.map((driver) => {
                const docs = driver.documents || []
                const approvedCount = docs.filter((d) => d.status === 'APPROVED').length
                const hasRejected = docs.some((d) => d.status === 'REJECTED')
                const stage = getDriverVerificationStage(driver)

                return (
                  <div
                    key={driver.id}
                    data-testid={`applicant-card-${driver.id}`}
                    onClick={() => onSelectDriver(driver)}
                    className="group bg-surface border border-border hover:border-primary/50 hover:shadow-md rounded-xl p-3.5 transition-all cursor-pointer space-y-2.5 relative"
                  >
                    {/* Top row: Code + Stage Pill */}
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-primary bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                        {driver.driverCode}
                      </span>
                      {stage === 'REJECTED' ? (
                        <Badge variant="danger" className="text-[10px]">
                          Action Needed
                        </Badge>
                      ) : stage === 'APPROVED' ? (
                        <Badge variant="success" className="text-[10px]">
                          Approved
                        </Badge>
                      ) : stage === 'ACTIVE' ? (
                        <Badge variant="success" className="text-[10px]">
                          Active
                        </Badge>
                      ) : (
                        <span className="text-[10px] font-semibold text-text-muted bg-page px-1.5 py-0.5 rounded border border-border/80">
                          {column.label}
                        </span>
                      )}
                    </div>

                    {/* Driver Identity */}
                    <div>
                      <h5 className="text-xs font-bold text-text truncate group-hover:text-primary transition-colors">
                        {driver.fullName || 'Unnamed Lead'}
                      </h5>
                      <div className="flex items-center gap-1.5 text-[11px] text-text-muted mt-0.5">
                        <Phone className="w-3 h-3 text-text-muted shrink-0" />
                        <span className="font-mono truncate">{driver.phone || 'No phone'}</span>
                      </div>
                    </div>

                    {/* Region / Location info */}
                    {(() => {
                      const kanbanRegions = getDriverRegionNames(driver, availableRegions)
                      const regionText = kanbanRegions.length > 0 ? kanbanRegions.join(', ') : driver.zone
                      if (!regionText && !driver.district && !driver.locality) return null
                      return (
                        <div className="flex items-center gap-1 text-[10px] text-text-muted bg-page px-2 py-1 rounded-lg border border-border/60">
                          <MapPin className="w-3 h-3 text-primary/70 shrink-0" />
                          <span className="truncate">
                            {[regionText, driver.district || driver.locality].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )
                    })()}

                    {/* Bottom Status bar: Document Compliance */}
                    <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[10px]">
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-full border ${
                          approvedCount >= 4
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : hasRejected
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {hasRejected
                          ? '1+ Rejected'
                          : `${approvedCount}/4 Documents`}
                      </span>

                      <div className="flex items-center gap-0.5 font-medium text-primary group-hover:translate-x-0.5 transition-transform">
                        <span>Inspect</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
