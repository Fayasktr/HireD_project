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
      <div className="bg-surface rounded-2xl border border-border p-8 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-text-muted font-medium">Loading onboarding applications...</p>
      </div>
    )
  }

  if (drivers.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400 mb-3">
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
    <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50/80 border-b border-border text-[11px] font-bold uppercase tracking-wider text-text-muted select-none">
            <tr>
              <th className="py-3.5 px-4">Driver Code</th>
              <th className="py-3.5 px-4">Applicant Profile</th>
              <th className="py-3.5 px-4">Location</th>
              <th className="py-3.5 px-4">Vehicle Specification</th>
              <th className="py-3.5 px-4">KYC Documents</th>
              <th className="py-3.5 px-4">Application Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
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
                <tr
                  key={driver.id}
                  onClick={() => onSelectDriver(driver)}
                  className="hover:bg-page/60 transition-colors cursor-pointer group"
                >
                  {/* Driver Code */}
                  <td className="py-4 px-4 font-mono font-bold text-indigo-600">
                    <span className="bg-indigo-50/70 border border-indigo-200 px-2 py-0.5 rounded-md">
                      {driver.driverCode}
                    </span>
                  </td>

                  {/* Applicant Profile */}
                  <td className="py-4 px-4">
                    <span className="font-bold text-text text-sm block group-hover:text-indigo-600 transition-colors">
                      {driver.fullName}
                    </span>
                    <span className="text-text-muted text-[11px] font-mono block mt-0.5">
                      {driver.phone} {driver.email ? `• ${driver.email}` : ''}
                    </span>
                  </td>

                  {/* Preferred Location */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-1.5 text-text font-medium">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{driver.district || 'Ernakulam'}</span>
                    </div>
                    <span className="text-text-muted text-[11px] block mt-0.5 ml-5">
                      {driver.locality || 'Locality'}, {driver.pincode || '682030'}
                    </span>
                  </td>

                  {/* Vehicle Details */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-1.5 text-text font-medium">
                      <Car className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{driver.vehicleType || 'SUV_XL'}</span>
                    </div>
                    <span className="font-mono text-text-muted text-[11px] block mt-0.5 ml-5">
                      {driver.vehicleNumber || 'KL-07-XX-0000'}
                    </span>
                  </td>

                  {/* KYC Documents Progress */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-bold px-2 py-0.5 rounded-full text-[11px] border ${
                          approvedDocs === 6
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : rejectedDocs > 0
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        {approvedDocs}/6 Approved
                      </span>
                      {rejectedDocs > 0 && (
                        <span className="flex items-center gap-1 text-[11px] text-rose-600 font-semibold" title={`${rejectedDocs} document(s) rejected`}>
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {rejectedDocs} Needs Re-upload
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Application Status */}
                  <td className="py-4 px-4">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                        statusBadgeStyles[driver.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                      }`}
                    >
                      {driver.status.replace(/_/g, ' ')}
                    </span>
                  </td>

                  {/* Row Actions */}
                  <td className="py-4 px-4 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectDriver(driver)
                      }}
                      className="text-xs font-semibold hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200"
                    >
                      Review KYC
                      <ChevronRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
