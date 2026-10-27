import React from 'react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { SuperAdminHeader } from '../Components/SuperAdminHeader'
import { PointOfContactForm } from '../Components/PointOfContactForm'
import { LocationsManagementCard } from '../Components/LocationsManagementCard'
import {
  useOperatingLocationsQuery,
  usePointOfContactQuery,
} from '../Hooks/UseProfileQueries'

export const SuperAdminProfilePage: React.FC = () => {
  const admin = useAuthStore((state) => state.admin)
  const { data: locations = [] } = useOperatingLocationsQuery()
  const { data: contact } = usePointOfContactQuery()

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Super Admin Identity & Governance Card */}
      <SuperAdminHeader
        admin={admin}
        locations={locations}
        contact={contact}
      />

      {/* Point of Contact Configuration */}
      <PointOfContactForm />

      {/* Operating Locations Management (Add/Edit/Delete) */}
      <LocationsManagementCard />
    </div>
  )
}
