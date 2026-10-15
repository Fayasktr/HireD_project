import React from 'react'
import {
  X,
  Building2,
  Mail,
  Phone,
  SlidersHorizontal,
  Edit2,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  Clock,
  Truck,
  PackageCheck,
} from 'lucide-react'
import { Badge } from '@/Components/Ui/Badge'
import { Button } from '@/Components/Ui/Button'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

interface CompanyDetailDrawerProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onEdit: (company: Company) => void
  onConfigCommission: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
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
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-lg bg-surface border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-6 border-b border-border flex items-start justify-between bg-page/40">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant={isSuspended ? 'danger' : 'success'}>
                  {company.status}
                </Badge>
                <span className="font-mono text-xs text-text-muted">ID: {company.id}</span>
              </div>
              <h2 className="text-lg font-bold text-text flex items-center gap-2 mt-1">
                <Building2 className="w-5 h-5 text-brand" />
                <span>{company.name}</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-text-muted hover:text-text p-1.5 rounded-lg hover:bg-page transition-colors cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Operational Status Notice if Suspended */}
            {isSuspended && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Account Suspended</span>
                </div>
                <p className="text-xs text-red-700 dark:text-red-300">
                  New order creation blocked. Active in-flight trips continue to OTP delivery completion.
                </p>
              </div>
            )}

            {/* Metrics Overview */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-page/60 border border-border rounded-xl">
                <div className="flex items-center gap-2 text-text-muted text-xs">
                  <PackageCheck className="w-4 h-4 text-brand" />
                  <span>Total Orders</span>
                </div>
                <p className="text-xl font-bold text-text mt-1">
                  {company.totalOrdersCount ?? 0}
                </p>
              </div>

              <div className="p-3 bg-page/60 border border-border rounded-xl">
                <div className="flex items-center gap-2 text-text-muted text-xs">
                  <Truck className="w-4 h-4 text-emerald-500" />
                  <span>Active In-Flight Trips</span>
                </div>
                <p className="text-xl font-bold text-text mt-1">
                  {company.activeTripsCount ?? 0}
                </p>
              </div>
            </div>

            {/* Corporate Billing Metadata */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-text uppercase tracking-wider">
                Corporate Billing & Tax Registration
              </h3>
              <div className="space-y-2 p-4 bg-page/40 border border-border rounded-xl text-xs">
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-text-muted">GSTIN Number</span>
                  <span className="font-mono font-semibold text-text px-2 py-0.5 bg-page rounded border border-border">
                    {company.gstin}
                  </span>
                </div>
                <div className="py-1 border-b border-border/50">
                  <span className="text-text-muted block mb-1">Billing Address</span>
                  <div className="flex items-start gap-1.5 text-text">
                    <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" />
                    <span>{company.billingAddress}</span>
                  </div>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-text-muted">Onboarded On</span>
                  <span className="text-text">
                    {new Date(company.createdAt).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary SPOC User */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-text uppercase tracking-wider">
                Primary Single Point of Contact (SPOC)
              </h3>
              <div className="p-4 bg-page/40 border border-border rounded-xl space-y-2 text-xs">
                <p className="font-semibold text-text text-sm">{company.spoc?.name}</p>
                <div className="flex items-center gap-2 text-text-muted">
                  <Mail className="w-3.5 h-3.5" />
                  <a
                    href={`mailto:${company.spoc?.email}`}
                    className="text-brand hover:underline"
                  >
                    {company.spoc?.email}
                  </a>
                </div>
                <div className="flex items-center gap-2 text-text-muted">
                  <Phone className="w-3.5 h-3.5" />
                  <a
                    href={`tel:${company.spoc?.phone}`}
                    className="hover:text-text transition-colors"
                  >
                    {company.spoc?.phone}
                  </a>
                </div>
              </div>
            </div>

            {/* Commercial Split Details */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-text uppercase tracking-wider">
                  Commercial Commission Structure
                </h3>
                <button
                  type="button"
                  onClick={() => onConfigCommission(company)}
                  className="text-xs font-semibold text-brand hover:underline cursor-pointer flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Configure Rates</span>
                </button>
              </div>

              <div className="p-4 bg-page/40 border border-border rounded-xl space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">Driver Payout</span>
                  <span className="font-bold text-text">{driverPct}%</span>
                </div>
                {/* Visual bar */}
                <div className="w-full h-2.5 bg-page rounded-full overflow-hidden flex border border-border">
                  <div
                    className="h-full bg-slate-700 dark:bg-slate-300"
                    style={{ width: `${driverPct}%` }}
                  />
                  <div
                    className="h-full bg-brand"
                    style={{ width: `${hiredPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">Platform Commission (HireD)</span>
                  <span className="font-bold text-brand">{hiredPct}%</span>
                </div>

                {company.activeCommissionConfig?.effectiveFrom && (
                  <div className="pt-2 border-t border-border/50 text-[11px] text-text-muted flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    <span>
                      Effective since:{' '}
                      {new Date(company.activeCommissionConfig.effectiveFrom).toLocaleDateString(
                        'en-IN',
                        { dateStyle: 'medium' }
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Notes */}
            {company.notes && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-text uppercase tracking-wider">
                  Internal Notes
                </h3>
                <div className="p-3 bg-page/40 border border-border rounded-xl text-xs text-text-muted">
                  {company.notes}
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-border bg-page/40 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              onClick={() => onEdit(company)}
              className="flex-1 flex items-center justify-center gap-1.5"
            >
              <Edit2 className="w-4 h-4" />
              <span>Edit Details</span>
            </Button>

            <Button
              variant={isSuspended ? 'primary' : 'danger'}
              onClick={() => onToggleStatus(company, isSuspended ? 'ACTIVE' : 'SUSPENDED')}
              className="flex-1 flex items-center justify-center gap-1.5"
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Reactivate Account</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  <span>Suspend Account</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
