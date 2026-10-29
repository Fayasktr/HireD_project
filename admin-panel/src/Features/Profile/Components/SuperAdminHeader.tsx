import React from 'react'
import { ShieldCheck, Mail } from 'lucide-react'
import type { AuthAdmin } from '@/Features/Auth/Types'
import type { OperatingLocation, PointOfContactConfig } from '../Types'

interface SuperAdminHeaderProps {
  admin: AuthAdmin | null
  locations?: OperatingLocation[]
  contact?: PointOfContactConfig
}

export const SuperAdminHeader: React.FC<SuperAdminHeaderProps> = ({
  admin,
}) => {
  return (
    <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-sm">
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
              <span className="truncate">{admin?.email || 'Not available'}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
