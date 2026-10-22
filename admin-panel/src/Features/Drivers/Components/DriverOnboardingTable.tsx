import React from 'react'
import { FileCheck2, ChevronRight, Car, MapPin, AlertTriangle } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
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
        const approvedDocs = driver.documents?.filter((d) => d.status === 'APPROVED').length || 0
        const rejectedDocs = driver.documents?.filter((d) => d.status === 'REJECTED').length || 0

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
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-5 group"
          >
            {/* Grid of Essential Applicant Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
              {/* 1. Applicant Profile & Code */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                    {driver.driverCode}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                      statusBadgeStyles[driver.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                    }`}
                  >
                    {driver.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="font-bold text-text text-base group-hover:text-primary transition-colors mt-2 truncate">
                  {driver.fullName}
                </div>

                <span className="text-text-muted text-xs font-mono block mt-0.5">
                  {driver.phone} {driver.email ? `• ${driver.email}` : ''}
                </span>
              </div>

              {/* 2. Vehicle Specification */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Vehicle Details
                </span>
                <div className="flex items-center gap-1.5 text-text font-semibold text-sm mt-1">
                  <Car className="w-4 h-4 text-primary shrink-0" />
                  <span>{driver.vehicleType || 'SUV_XL'}</span>
                </div>
                <span className="font-mono text-text-muted text-xs font-medium block mt-0.5">
                  {driver.vehicleNumber || 'KL-07-XX-0000'}
                </span>
              </div>

              {/* 3. Location Area */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Location & Area
                </span>
                <div className="flex items-center gap-1.5 text-text font-semibold text-sm mt-1">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <span>{driver.district || 'Ernakulam'}</span>
                </div>
                <span className="text-text-muted text-xs block mt-0.5">
                  {driver.locality || 'Locality'}, {driver.pincode || '682030'}
                </span>
              </div>

              {/* 4. KYC Documents Progress */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  KYC Progress
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full text-xs border ${
                      approvedDocs === 6
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : rejectedDocs > 0
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-purple-50 text-primary border-purple-200'
                    }`}
                  >
                    {approvedDocs}/6 Approved
                  </span>
                  {rejectedDocs > 0 && (
                    <span className="flex items-center gap-1 text-[11px] text-rose-600 font-semibold" title={`${rejectedDocs} document(s) rejected`}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Needs Re-upload
                    </span>
                  )}
                </div>
                <span className="text-text-muted text-xs block mt-0.5">
                  Submitted {new Date(driver.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            </div>

            {/* Right: Review Action Button */}
            <div className="flex items-center justify-end shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border">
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
