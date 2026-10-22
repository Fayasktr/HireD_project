import React from 'react'
import { Users, ChevronRight, Car, MapPin, Star, ShieldAlert, CheckCircle2 } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { Driver } from '../Types'

interface DriversTableProps {
  drivers: Driver[]
  isLoading: boolean
  onSelectDriver: (driver: Driver) => void
}

export const DriversTable: React.FC<DriversTableProps> = ({
  drivers,
  isLoading,
  onSelectDriver,
}) => {
  if (isLoading) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-8 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-text-muted font-medium">Loading driver fleet roster...</p>
      </div>
    )
  }

  if (drivers.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400 mb-3">
          <Users className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-text">No fleet drivers found</h3>
        <p className="text-xs text-text-muted mt-1 max-w-sm">
          No drivers match the active filters or search parameters.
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
              <th className="py-3.5 px-4">Driver Partner</th>
              <th className="py-3.5 px-4">Vehicle Specification</th>
              <th className="py-3.5 px-4">Preferred Location</th>
              <th className="py-3.5 px-4">Performance</th>
              <th className="py-3.5 px-4">Wallet Balance</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {drivers.map((driver) => {
              const isSuspended = driver.status === 'SUSPENDED'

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

                  {/* Driver Partner */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-text text-sm group-hover:text-indigo-600 transition-colors">
                        {driver.fullName}
                      </span>
                      {driver.isOnline && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Online" />
                      )}
                    </div>
                    <span className="text-text-muted text-[11px] font-mono block mt-0.5">
                      {driver.phone}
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

                  {/* Location */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-1.5 text-text font-medium">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{driver.district || 'Ernakulam'}</span>
                    </div>
                    <span className="text-text-muted text-[11px] block mt-0.5 ml-5">
                      {driver.locality || 'Locality'}
                    </span>
                  </td>

                  {/* Performance */}
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-1.5 text-amber-600 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{driver.rating?.toFixed(1) || '4.8'}</span>
                    </div>
                    <span className="text-text-muted text-[11px] block mt-0.5">
                      {driver.totalTrips || 0} Trips Completed
                    </span>
                  </td>

                  {/* Wallet Balance */}
                  <td className="py-4 px-4 font-mono font-bold text-text">
                    ₹{driver.walletBalance?.toLocaleString('en-IN') || '0'}
                  </td>

                  {/* Status */}
                  <td className="py-4 px-4">
                    {isSuspended ? (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200 uppercase tracking-wider inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Suspended
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    )}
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
                      360 Profile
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
