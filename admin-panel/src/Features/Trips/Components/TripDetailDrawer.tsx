import React from 'react'
import {
  X,
  MapPin,
  Car,
  KeyRound,
  IndianRupee,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { Trip } from '../Types'

interface TripDetailDrawerProps {
  trip: Trip | null
  isOpen: boolean
  onClose: () => void
  onAssignDriver: (trip: Trip) => void
}

export const TripDetailDrawer: React.FC<TripDetailDrawerProps> = ({
  trip,
  isOpen,
  onClose,
  onAssignDriver,
}) => {
  if (!isOpen || !trip) return null

  const statusStyles: Record<string, string> = {
    UNASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
    ASSIGNED: 'bg-indigo-50 text-primary border-purple-200',
    STARTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    COMPLETED: 'bg-gray-100 text-gray-700 border-gray-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className="fixed top-0 right-0 bottom-0 w-full max-w-2xl bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-6 border-b border-border flex items-start justify-between bg-surface shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                {trip.tripCode}
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                  statusStyles[trip.status] || 'bg-gray-100 text-gray-600 border-gray-200'
                }`}
              >
                {trip.status}
              </span>
            </div>
            <h2 className="text-xl font-bold text-text mt-2">{trip.clientName}</h2>
            <p className="text-xs text-text-muted mt-0.5 font-mono">
              Contact: {trip.contactPersonName} • {trip.contactPersonPhone}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-text-muted hover:text-text hover:bg-page rounded-xl transition-colors cursor-pointer"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* OTP Verification Code Highlight */}
          <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-primary tracking-wider">
                  Customer Delivery OTP
                </span>
                <p className="font-mono font-bold text-2xl text-text tracking-widest mt-0.5">
                  {trip.otpCode}
                </p>
              </div>
            </div>
            <span className="text-xs text-text-muted text-right">
              Verified by driver at trip end
            </span>
          </div>

          {/* Route & Coordinate Details */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" />
              Route & Geographic Coordinates
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500 shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase">Pickup Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.pickupAddress}</p>
                  <p className="font-mono text-[11px] text-text-muted mt-0.5">
                    Coordinates: [{trip.pickupLatitude.toFixed(4)}, {trip.pickupLongitude.toFixed(4)}]
                  </p>
                </div>
              </div>

              <div className="w-0.5 h-6 bg-border ml-1.5" />

              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-primary shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-primary uppercase">Dropoff Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.dropAddress}</p>
                  <p className="font-mono text-[11px] text-text-muted mt-0.5">
                    Coordinates: [{trip.dropLatitude.toFixed(4)}, {trip.dropLongitude.toFixed(4)}]
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Driver & Vehicle Specifications */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <Car className="w-4 h-4 text-primary" />
              Assigned Fleet Resource
            </h3>

            {trip.driverId ? (
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-text-muted">Assigned Driver:</span>
                  <p className="font-bold text-text text-sm mt-0.5">{trip.driverName}</p>
                  <p className="font-mono text-text-muted mt-0.5">{trip.driverPhone}</p>
                </div>
                <div>
                  <span className="text-text-muted">Vehicle Assigned:</span>
                  <p className="font-mono font-bold text-primary text-sm mt-0.5">
                    {trip.driverVehicleNumber || 'Plate pending'}
                  </p>
                  <p className="text-text-muted mt-0.5">{trip.vehicleType}</p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold text-amber-900 block">Driver Not Yet Assigned</span>
                  <span className="text-amber-800 text-[11px]">
                    This trip is in the unassigned dispatch queue.
                  </span>
                </div>
                <Button
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="bg-primary hover:bg-primary-dark text-white font-semibold text-xs"
                >
                  Assign Driver
                </Button>
              </div>
            )}
          </div>

          {/* Financials & Split */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-primary" />
              Commercial Value & Split
            </h3>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 bg-gray-50 rounded-xl border border-border">
                <span className="text-[10px] font-semibold text-text-muted uppercase">Agreed Fare</span>
                <p className="text-lg font-bold text-text mt-0.5">₹{trip.tripAmount.toLocaleString('en-IN')}</p>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-[10px] font-semibold text-emerald-800 uppercase">Driver Payout</span>
                <p className="text-lg font-bold text-emerald-700 mt-0.5">
                  ₹{trip.driverShareAmount.toLocaleString('en-IN')}
                </p>
                <span className="text-[10px] text-emerald-600 font-mono">({trip.driverSplitPercent}%)</span>
              </div>

              <div className="p-3 bg-purple-50 rounded-xl border border-purple-200">
                <span className="text-[10px] font-semibold text-primary uppercase">Platform Share</span>
                <p className="text-lg font-bold text-primary mt-0.5">
                  ₹{trip.companyShareAmount.toLocaleString('en-IN')}
                </p>
                <span className="text-[10px] text-purple-600 font-mono">({100 - trip.driverSplitPercent}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-border bg-surface shrink-0 flex items-center justify-between">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>

          {!trip.driverId && trip.status === 'UNASSIGNED' && (
            <Button
              onClick={() => onAssignDriver(trip)}
              className="bg-primary hover:bg-primary-dark text-white font-semibold px-4 cursor-pointer"
            >
              Assign Driver
            </Button>
          )}
        </div>
      </aside>
    </>
  )
}
