import React from 'react'
import { FileCheck2, ChevronRight, MapPin, AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import type { Driver } from '../Types'

interface DriverOnboardingTableProps {
  drivers: Driver[]
  isLoading: boolean
  onSelectDriver: (driver: Driver) => void
}

export const DriverOnboardingTable: React.FC<DriverOnboardingTableProps> = ({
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
        <p className="text-xs text-text-muted font-medium">Loading onboarding applications...</p>
      </div>
    )
  }

  if (drivers.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-3">
          <FileCheck2 className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-text">No onboarding applications found</h3>
        <p className="text-xs text-text-muted mt-1 max-w-sm">
          No driver registrations match the selected status filters or search query.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="onboarding-list">
      {drivers.map((driver) => {
        const approvedDocs = driver.kycSummary?.approvedCount ?? (driver.documents?.filter((d) => d.status === 'APPROVED').length || 0)
        const rejectedDocs = driver.kycSummary?.rejectedCount ?? (driver.documents?.filter((d) => d.status === 'REJECTED').length || 0)
        const reuploadedDocs = driver.documents?.filter((d) => d.status === 'RE_UPLOADED').length || 0
        const driverRegions = getDriverRegionNames(driver, availableRegions)
        const regionDisplay =
          driverRegions.length > 0
            ? driverRegions.join(', ')
            : driver.zone || driver.preferredZone || driver.district || '—'

        const statusBadgeStyles: Record<string, string> = {
          PENDING_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
          PENDING_ONBOARDING: 'bg-gray-100 text-gray-700 border-gray-200',
          ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
        }

        return (
          <div
            key={driver.id}
            data-testid={`applicant-card-${driver.id}`}
            onClick={() => onSelectDriver(driver)}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all cursor-pointer flex flex-col gap-4 group"
          >
            {/* Top Row: Driver Code on Left, 5/7 Approved Tag on Right Top */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                {driver.driverCode}
              </span>

              {/* 5/7 Approved Tag moved to Right Top */}
              <span
                className={`font-bold px-2.5 py-0.5 rounded-full text-xs border ${
                  approvedDocs === 7
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : rejectedDocs > 0
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : reuploadedDocs > 0
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-purple-50 text-primary border-purple-200'
                }`}
              >
                {approvedDocs}/7 Approved
              </span>
            </div>

            {/* Grid of Essential Applicant Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 items-center">
              {/* 1. Applicant Profile (Name, Phone, Email each in its own row, and Status below them) */}
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-purple-50 border border-purple-200/80 flex items-center justify-center shrink-0 shadow-2xs group-hover:border-primary/40 transition-colors mt-0.5">
                  {driver.profileImageUrl ? (
                    <img
                      src={driver.profileImageUrl}
                      alt={driver.fullName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                        const fallback = e.currentTarget.parentElement?.querySelector('.driver-avatar-fallback') as HTMLElement | null
                        if (fallback) fallback.classList.remove('hidden')
                      }}
                    />
                  ) : null}
                  <span
                    className={`driver-avatar-fallback text-xs font-bold text-primary ${
                      driver.profileImageUrl ? 'hidden' : 'flex'
                    }`}
                  >
                    {(driver.fullName?.trim() || 'DR').slice(0, 2).toUpperCase()}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  {/* Row 1: Full Name */}
                  <div className="font-bold text-text text-base group-hover:text-primary transition-colors truncate">
                    {driver.fullName}
                  </div>

                  {/* Row 2: Phone */}
                  <div className="text-text-muted text-xs font-mono truncate">
                    {driver.phone}
                  </div>

                  {/* Row 3: Email */}
                  {driver.email ? (
                    <div className="text-text-muted text-xs font-mono truncate">
                      {driver.email}
                    </div>
                  ) : null}

                  {/* Row 4: Status below name, email, and phone */}
                  <div className="pt-0.5">
                    <span
                      className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                        statusBadgeStyles[driver.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                      }`}
                    >
                      {driver.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. KYC Progress & Things moved to Center (Column 2) */}
              <div className="sm:text-center flex flex-col sm:items-center">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  KYC Progress
                </span>

                <div className="mt-1.5 flex flex-col sm:items-center gap-1">
                  {/* Mini visual indicator */}
                  <div className="w-full max-w-[140px] bg-gray-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        approvedDocs === 7
                          ? 'bg-emerald-500'
                          : rejectedDocs > 0
                          ? 'bg-rose-500'
                          : 'bg-primary'
                      }`}
                      style={{ width: `${Math.round((approvedDocs / 7) * 100)}%` }}
                    />
                  </div>

                  {rejectedDocs > 0 ? (
                    <span
                      className="flex items-center gap-1 text-[11px] text-rose-600 font-semibold mt-0.5"
                      title={`${rejectedDocs} document(s) rejected`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Needs Re-upload
                    </span>
                  ) : reuploadedDocs > 0 ? (
                    <span
                      className="flex items-center gap-1 text-[11px] text-indigo-600 font-semibold mt-0.5"
                      title={`${reuploadedDocs} document(s) re-uploaded`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      Re-uploaded
                    </span>
                  ) : null}

                  <span className="text-text-muted text-xs block mt-0.5">
                    Submitted {new Date(driver.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>

              {/* 3. Preferred Working Zone / Operating Regions */}
              <div className="sm:text-right flex flex-col sm:items-end">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  {driverRegions.length > 1 ? 'Operating Regions' : 'Preferred Zone'}
                </span>
                <div className="flex items-center sm:justify-end gap-1.5 text-text font-semibold text-sm mt-1 flex-wrap">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  {driverRegions.length > 1 ? (
                    <div className="flex flex-wrap items-center sm:justify-end gap-1">
                      {driverRegions.map((regionName) => (
                        <span
                          key={regionName}
                          className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-primary border border-purple-200"
                        >
                          {regionName}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span>{regionDisplay}</span>
                  )}
                </div>
                {driver.locality && (
                  <span className="text-text-muted text-xs block mt-0.5 truncate max-w-[160px]">
                    {driver.locality}
                  </span>
                )}
              </div>
            </div>

            {/* Bottom: Review Action Button */}
            <div className="flex items-center justify-end pt-3 border-t border-border">
              <Button
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectDriver(driver)
                }}
                className="text-xs font-semibold hover:bg-purple-50 hover:text-primary hover:border-purple-200"
              >
                Review KYC
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
