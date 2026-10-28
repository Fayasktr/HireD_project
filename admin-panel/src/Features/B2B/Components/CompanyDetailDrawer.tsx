import React from 'react'
import {
  X,
  Building2,
  Mail,
  Phone,
  SlidersHorizontal,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  Clock,
  Truck,
  PackageCheck,
  Percent,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

interface CompanyDetailDrawerProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onEdit: (company: Company) => void
  onConfigCommission: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString)
    const day = d.toLocaleDateString('en-GB', { day: '2-digit' })
    const month = d.toLocaleDateString('en-GB', { month: 'short' })
    const year = d.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return isoString
  }
}

export const CompanyDetailDrawer: React.FC<CompanyDetailDrawerProps> = ({
  company,
  isOpen,
  onClose,
  onEdit,
  onConfigCommission,
  onToggleStatus,
}) => {
  if (!isOpen || !company) return null

  const driverPct = company.activeCommissionConfig?.driverSharePct ?? 30
  const hiredPct = company.activeCommissionConfig?.hiredSharePct ?? 70
  const isSuspended = company.status === 'SUSPENDED'

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div className="w-screen max-w-2xl bg-white border-l border-gray-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
          {/* Drawer Header */}
          <div className="p-4 sm:p-6 md:p-8 border-b border-gray-100 flex items-start justify-between bg-gradient-to-b from-gray-50/80 to-white">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center font-extrabold text-[#4F46E5] text-base shrink-0 shadow-2xs">
                {company.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0].toUpperCase())
                  .join('') || <Building2 className="w-6 h-6" />}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold ${
                      !isSuspended
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100/60'
                        : 'bg-gray-100 text-gray-500 border border-gray-200/60'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        !isSuspended ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    />
                    <span>{isSuspended ? 'Suspended' : 'Active'}</span>
                  </span>
                  <span className="font-mono text-xs font-medium text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-md">
                    {company.id}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
                  {company.name}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-700 p-2 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer shrink-0 ml-4"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6">
            {/* Operational Status Notice if Suspended */}
            {isSuspended && (
              <div className="p-5 bg-rose-50/80 border border-rose-200/80 rounded-2xl space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-700 uppercase tracking-wide">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Account Suspended</span>
                </div>
                <p className="text-xs text-rose-600 leading-relaxed font-normal">
                  New order creation blocked. Existing in-flight trips will continue unaffected to OTP fulfillment.
                </p>
              </div>
            )}

            {/* Metrics Overview Tiles */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-gray-50/80 border border-gray-100 rounded-2xl">
                <div className="flex items-center gap-2 text-gray-400 text-xs font-medium">
                  <PackageCheck className="w-4 h-4 text-[#4F46E5]" />
                  <span>Total Orders</span>
                </div>
                <p className="text-2xl font-extrabold text-gray-900 mt-2 tracking-tight">
                  {company.totalOrdersCount ?? 142}
                </p>
              </div>

              <div className="p-5 bg-gray-50/80 border border-gray-100 rounded-2xl">
                <div className="flex items-center gap-2 text-gray-400 text-xs font-medium">
                  <Truck className="w-4 h-4 text-emerald-500" />
                  <span>Active In-Flight Trips</span>
                </div>
                <p className="text-2xl font-extrabold text-gray-900 mt-2 tracking-tight">
                  {company.activeTripsCount ?? 5}
                </p>
              </div>
            </div>

            {/* Corporate Profile Card */}
            <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Corporate Billing & Tax Registration
              </h3>
              <div className="space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400 text-xs font-medium">Legal Name</span>
                  <span className="font-semibold text-gray-900 text-right">{company.name}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-400 text-xs font-medium">GSTIN</span>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700">
                    {company.gstin}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400 text-xs font-medium flex items-center gap-1.5 shrink-0">
                    <MapPin className="w-3.5 h-3.5" /> Billing Address
                  </span>
                  <span className="text-gray-700 text-right text-xs max-w-xs leading-relaxed">
                    {company.billingAddress}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2 border-t border-gray-100">
                  <span className="text-gray-400 text-xs font-medium flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Registered Date
                  </span>
                  <span className="text-gray-700 text-xs font-medium">
                    {formatDate(company.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary SPOC Card */}
            <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Primary Single Point of Contact (SPOC)
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs font-medium">Contact Person</span>
                  <span className="font-semibold text-gray-900">{company.spoc?.name || 'Unassigned'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs font-medium flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Work Email
                  </span>
                  <a
                    href={`mailto:${company.spoc?.email}`}
                    className="text-[#4F46E5] font-medium text-xs hover:underline"
                  >
                    {company.spoc?.email || '—'}
                  </a>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs font-medium flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> Phone Number
                  </span>
                  <span className="text-gray-700 font-mono text-xs">
                    {company.spoc?.phone || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Commercial Split Card */}
            <div className="p-6 bg-indigo-50/30 border border-indigo-100/70 rounded-2xl space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                  <Percent className="w-4 h-4 text-[#4F46E5]" />
                  <span>Payout Split Structure</span>
                </h3>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-100/80 px-2.5 py-0.5 rounded-full">
                  Active Payout Split
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-2xs text-center">
                  <span className="text-xs font-medium text-emerald-600">Driver Share</span>
                  <p className="text-2xl font-extrabold text-gray-900 mt-1">{driverPct}%</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-2xs text-center">
                  <span className="text-xs font-medium text-[#4F46E5]">HireD Share</span>
                  <p className="text-2xl font-extrabold text-gray-900 mt-1">{hiredPct}%</p>
                </div>
              </div>

              {/* Two-Tone Visual Bar */}
              <div className="space-y-1.5">
                <div className="w-full h-2.5 bg-indigo-100/80 rounded-full overflow-hidden flex">
                  <div
                    className="bg-[#4F46E5] h-full rounded-full transition-all duration-300"
                    style={{ width: `${driverPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-semibold text-gray-400">
                  <span>Driver: {driverPct}%</span>
                  <span>HireD: {hiredPct}%</span>
                </div>
              </div>

              {/* Sample simulation */}
              <div className="p-4 bg-white/90 rounded-xl border border-indigo-100/60 text-xs space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  ₹10,000 Order Settlement Preview
                </span>
                <div className="flex justify-between font-semibold">
                  <span className="text-emerald-700">Driver Receives: ₹{(10000 * (driverPct / 100)).toLocaleString('en-IN')}</span>
                  <span className="text-indigo-700">Platform Retains: ₹{(10000 * (hiredPct / 100)).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Drawer Actions Footer */}
          <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row items-center gap-3">
            <Button
              className="w-full sm:flex-1 bg-[#4F46E5] hover:bg-[#4338CA] text-white py-2.5"
              onClick={() => onConfigCommission(company)}
            >
              <SlidersHorizontal className="w-4 h-4 mr-2" />
              <span>Payout Split</span>
            </Button>

            <Button
              variant="secondary"
              className="w-full sm:flex-1 py-2.5"
              onClick={() => onEdit(company)}
            >
              <Pencil className="w-4 h-4 mr-2" />
              <span>Edit Profile</span>
            </Button>

            <Button
              variant={isSuspended ? 'primary' : 'danger'}
              className="w-full sm:flex-1 py-2.5"
              onClick={() => onToggleStatus(company, isSuspended ? 'ACTIVE' : 'SUSPENDED')}
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  <span>Reactivate</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 mr-2" />
                  <span>Suspend</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
