import React, { useMemo } from 'react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { SuperAdminHeader } from '../Components/SuperAdminHeader'
import { PointOfContactForm } from '../Components/PointOfContactForm'
import { RegionsManagementCard } from '@/Features/Regions'
import {
  useAdminProfileQuery,
  usePointOfContactQuery,
} from '../Hooks/UseProfileQueries'

export const SuperAdminProfilePage: React.FC = () => {
  const admin = useAuthStore((state) => state.admin)
  const { data: profile } = useAdminProfileQuery()
  const { data: contact } = usePointOfContactQuery()

  const activeAdmin = useMemo(() => {
    if (!profile) return admin
    return {
      id: admin?.id || 'admin-profile',
      name: profile.name || admin?.name || 'Super Administrator',
      email: profile.email || admin?.email || '',
      isSuperAdmin: admin?.isSuperAdmin ?? true,
    }
  }, [admin, profile])

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Super Admin Identity & Governance Card */}
      <SuperAdminHeader
        admin={activeAdmin}
        contact={contact}
      />

      {/* Point of Contact Configuration */}
      <PointOfContactForm />

      {/* Operational Geographic Regions Management (Platform Admin) */}
      <RegionsManagementCard />
    </div>
  )
}
