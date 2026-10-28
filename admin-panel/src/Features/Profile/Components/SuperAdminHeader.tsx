import React from 'react'
import { ShieldCheck, MapPin, PhoneCall, Mail } from 'lucide-react'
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
    <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between gap-3 sm:gap-4">
        {/* Profile Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-lg shadow-inner shrink-0">
            {admin?.name?.charAt(0).toUpperCase() || 'S'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold text-foreground truncate">
                {admin?.name || 'Super Administrator'}
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                <ShieldCheck className="w-3 h-3" />
                Super Admin
              </span>
            </div>
            <p className="text-xs text-foreground-muted mt-0.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-foreground-muted shrink-0" />
              <span className="truncate">{admin?.email || 'superadmin@hired.com'}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-3 border-t border-border">
        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-xl px-3 py-2 border border-border/60 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-foreground-muted font-medium leading-none">Service Locations</p>
            <p className="text-sm font-bold text-foreground mt-1 leading-none">
              {totalLocations} <span className="text-[11px] font-normal text-foreground-muted">({activeLocations} active)</span>
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-xl px-3 py-2 border border-border/60 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-foreground-muted font-medium leading-none">Support Phone</p>
            <p className="text-sm font-bold text-foreground truncate mt-1 leading-none">
              {contact?.primaryPhone || '+91 98470 12345'}
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/30 hover:bg-surface-muted/50 transition-colors rounded-xl px-3 py-2 border border-border/60 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-foreground-muted font-medium leading-none">Support Email</p>
            <p className="text-sm font-bold text-foreground truncate mt-1 leading-none">
              {contact?.email || 'support@hired.com'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
