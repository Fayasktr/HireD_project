import React, { useState } from 'react'
import {
  FileCheck2,
  ChevronRight,
  Phone,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import type { Driver, DriverVerificationStage } from '../Types'
import { getDriverVerificationStage } from '../Types'

interface DriverLeadsTableProps {
  drivers: Driver[]
  isLoading: boolean
  onSelectDriver: (driver: Driver) => void
}

type StageFilter = 'ALL' | DriverVerificationStage

export const DriverLeadsTable: React.FC<DriverLeadsTableProps> = ({
  drivers,
  isLoading,
  onSelectDriver,
}) => {
  const [selectedStage, setSelectedStage] = useState<StageFilter>('ALL')
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

  if (isLoading) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-text-muted font-medium">Loading driver leads...</p>
      </div>
    )
  }

  // Filter by selected stage tab
  const filteredDrivers = drivers.filter((driver) => {
    if (selectedStage === 'ALL') return true
    return getDriverVerificationStage(driver) === selectedStage
  })

  const stages: Array<{ id: StageFilter; label: string }> = [
    { id: 'ALL', label: 'All Leads' },
    { id: 'SUBMITTED', label: 'Submitted' },
    { id: 'UNDER_REVIEW', label: 'Under Review' },
    { id: 'VERIFIED', label: 'Verified' },
    { id: 'REJECTED', label: 'Action Needed' },
    { id: 'APPROVED', label: 'Approved' },
    { id: 'ACTIVE', label: 'Active' },
  ]

  const stageBadge = (stage: DriverVerificationStage) => {
    switch (stage) {
      case 'SUBMITTED':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-500" />
            Submitted
          </span>
        )
      case 'UNDER_REVIEW':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-500" />
            Under Review
          </span>
        )
      case 'VERIFIED':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-indigo-500" />
            Verified
          </span>
        )
      case 'REJECTED':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-rose-500" />
            Corrections Needed
          </span>
        )
      case 'APPROVED':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-purple-600" />
            Approved
          </span>
        )
      case 'ACTIVE':
        return (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Active Fleet
          </span>
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-4">
      {/* Stage Tabs Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-surface border border-border rounded-xl">
        {stages.map((st) => {
          const count =
            st.id === 'ALL'
              ? drivers.length
              : drivers.filter((d) => getDriverVerificationStage(d) === st.id).length
          const isSelected = selectedStage === st.id

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStage(st.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-muted hover:text-text hover:bg-surface-muted'
              }`}
            >
              <span>{st.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Leads Table */}
      {filteredDrivers.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-3">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-text">No driver leads found</h3>
          <p className="text-xs text-text-muted mt-1 max-w-sm">
            No applicants match the selected stage filter or current region criteria.
          </p>
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-page/60 text-[11px] font-bold text-text-muted uppercase tracking-wider">
                  <th className="py-3.5 px-4">Driver Code & Lead</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Region / Hub</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-4">KYC Documents</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-xs">
                {filteredDrivers.map((driver) => {
                  const stage = getDriverVerificationStage(driver)
                  const docs = driver.documents || []
                  const approvedCount = docs.filter((d) => d.status === 'APPROVED').length
                  const hasRejected = docs.some((d) => d.status === 'REJECTED')
                  const hasReuploaded = docs.some((d) => d.status === 'RE_UPLOADED')
                  const leadRegions = getDriverRegionNames(driver, availableRegions)

                  return (
                    <tr
                      key={driver.id}
                      data-testid={`lead-row-${driver.id}`}
                      className="hover:bg-surface-muted/50 transition-colors group cursor-pointer"
                      onClick={() => onSelectDriver(driver)}
                    >
                      {/* Driver Code & Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                            {driver.driverCode}
                          </span>
                          <div>
                            <p className="font-bold text-text group-hover:text-primary transition-colors">
                              {driver.fullName || 'Lead Driver'}
                            </p>
                            <p className="text-[11px] text-text-muted font-mono">{driver.id.slice(0, 8)}</p>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-text-muted">
                          <Phone className="w-3.5 h-3.5 text-text-muted/70 shrink-0" />
                          <span className="font-mono text-text text-xs">{driver.phone || '—'}</span>
                        </div>
                      </td>

                      {/* Region / Hub */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-text-muted text-xs flex-wrap">
                          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                          {leadRegions.length > 1 ? (
                            <div className="flex flex-wrap gap-1">
                              {leadRegions.map((r) => (
                                <span
                                  key={r}
                                  className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-primary border border-purple-200"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span>{leadRegions[0] || driver.zone || driver.district || 'Unassigned'}</span>
                          )}
                        </div>
                      </td>

                      {/* Stage Badge */}
                      <td className="py-3.5 px-4">{stageBadge(stage)}</td>

                      {/* 4-Document Compliance */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-semibold px-2.5 py-0.5 rounded-full text-xs border ${
                            approvedCount >= 4
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : hasRejected
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : hasReuploaded
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {hasRejected ? 'Action Needed' : hasReuploaded ? 'Re-uploaded' : `${approvedCount}/4 Verified`}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectDriver(driver)
                          }}
                          className="text-xs font-semibold gap-1"
                        >
                          <span>Inspect</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
