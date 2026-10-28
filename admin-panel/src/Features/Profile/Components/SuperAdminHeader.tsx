import React from 'react'
import { ShieldCheck, MapPin, PhoneCall, Mail, CheckCircle2 } from 'lucide-react'
import type { AuthAdmin } from '@/Features/Auth/Types'
import type { OperatingLocation, PointOfContactConfig } from '../Types'

interface SuperAdminHeaderProps {
  admin: AuthAdmin | null
  locations?: OperatingLocation[]
  contact?: PointOfContactConfig
}

export const SuperAdminHeader: React.FC<SuperAdminHeaderProps> = ({
  admin,
  locations = [],
  contact,
}) => {
  const activeLocations = locations.filter((loc) => loc.status === 'ACTIVE').length
  const totalLocations = locations.length

  return (
    <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        {/* Profile Info */}
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-2xl shadow-inner shrink-0">
            {admin?.name?.charAt(0).toUpperCase() || 'S'}
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-foreground">
                {admin?.name || 'Super Administrator'}
              </h1>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Active Privilege
              </span>
            </div>
            <p className="text-sm text-foreground-muted mt-2 flex items-center gap-2">
              <Mail className="w-4 h-4 text-foreground-muted" />
              <span>{admin?.email || 'superadmin@hired.com'}</span>
            </p>
          </div>
        </div>

        {/* System Administration pill */}
        <div className="bg-surface-muted/50 border border-border px-4 py-3 rounded-2xl text-xs text-foreground-muted space-y-1 self-start md:self-auto">
          <p className="font-semibold text-foreground text-sm">System Administration</p>
          <p>Manage operating locations and platform contact channels</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-border">
        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-2xl p-4 border border-border/60 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-foreground-muted font-medium">Service Locations</p>
            <p className="text-lg font-bold text-foreground mt-0.5">
              {totalLocations} <span className="text-xs font-normal text-foreground-muted">({activeLocations} active)</span>
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-2xl p-4 border border-border/60 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-foreground-muted font-medium">Support Phone</p>
            <p className="text-sm font-bold text-foreground truncate mt-0.5">
              {contact?.primaryPhone || '+91 98470 12345'}
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-2xl p-4 border border-border/60 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-foreground-muted font-medium">Support Email</p>
            <p className="text-sm font-bold text-foreground truncate mt-0.5">
              {contact?.email || 'support@hired.com'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
