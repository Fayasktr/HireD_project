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
    <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Profile Info */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-2xl shadow-inner">
            {admin?.name?.charAt(0).toUpperCase() || 'S'}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-foreground">
                {admin?.name || 'Super Administrator'}
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3" />
                Active Privilege
              </span>
            </div>
            <p className="text-sm text-foreground-muted mt-1 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5" />
              <span>{admin?.email || 'superadmin@hired.com'}</span>
            </p>
          </div>
        </div>

        {/* Access info tag */}
        <div className="bg-surface-muted/60 border border-border px-4 py-2.5 rounded-xl text-xs text-foreground-muted space-y-0.5">
          <p className="font-semibold text-foreground">System Governance Level</p>
          <p>Global Operating Zones & Point of Contact Administration</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border">
        <div className="bg-surface-muted/40 rounded-xl p-3.5 border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-foreground-muted font-medium">Available Operating Places</p>
            <p className="text-lg font-bold text-foreground">
              {totalLocations} <span className="text-xs font-normal text-foreground-muted">({activeLocations} active)</span>
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/40 rounded-xl p-3.5 border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-foreground-muted font-medium">Official Dispatch Hotline</p>
            <p className="text-sm font-bold text-foreground truncate max-w-[170px]">
              {contact?.primaryPhone || '+91 98470 12345'}
            </p>
          </div>
        </div>

        <div className="bg-surface-muted/40 rounded-xl p-3.5 border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-primary flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-foreground-muted font-medium">Support Inbox</p>
            <p className="text-sm font-bold text-foreground truncate max-w-[170px]">
              {contact?.email || 'support@hired.com'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
