import React, { useState } from 'react'
import { Search, RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { DriverOnboardingMetricsCards } from '../Components/DriverOnboardingMetricsCards'
import { DriverOnboardingTable } from '../Components/DriverOnboardingTable'
import { DriverOnboardingDrawer } from '../Components/DriverOnboardingDrawer'
import { useOnboardingApplications } from '../Hooks/UseDriverQueries'
import type { Driver } from '../Types'

export const DriverOnboardingPage: React.FC = () => {
  const [search, setSearch] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)

  const { data, isLoading, refetch, isFetching } = useOnboardingApplications({
    search: search.trim() || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
  })

  const applications = data?.items || []
  const activeDriver = applications.find((d) => d.id === selectedDriver?.id) || selectedDriver
  const summary = data?.summary || {
    totalOnboarding: 0,
    pendingReview: 0,
    pendingOnboarding: 0,
    correctionsNeeded: 0,
    activatedCount: 0,
  }

  const handleSelectDriver = (driver: Driver) => {
    setSelectedDriver(driver)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedDriver(null)
  }

  const tabs = [
    { id: 'ALL', label: 'All Applications' },
    { id: 'PENDING_REVIEW', label: 'Awaiting Verification' },
    { id: 'CORRECTIONS', label: 'Requires Re-upload' },
    { id: 'PENDING_ONBOARDING', label: 'Incomplete' },
    { id: 'ACTIVE', label: 'Activated' },
  ]

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Driver Onboarding Desk</h1>
          <p className="text-xs text-text-muted mt-1">
            Review KYC document submissions, verify vehicle registrations, and approve driver partners into active fleet service.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Metrics */}
      <DriverOnboardingMetricsCards
        summary={summary}
        activeTab={statusFilter}
        onSelectTab={(tab) => setStatusFilter(tab)}
      />

      {/* Filter Tabs & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-3.5 rounded-2xl border border-border shadow-2xs">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {tabs.map((tab) => {
              const isSelected = statusFilter === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-text-muted hover:text-text hover:bg-page'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code, name, phone, plate..."
              className="pl-10 text-xs"
            />
          </div>
        </div>

        {/* Applications Cards */}
        <DriverOnboardingTable
          drivers={applications}
          isLoading={isLoading}
          onSelectDriver={handleSelectDriver}
        />
      </div>

      {/* Review Drawer */}
      <DriverOnboardingDrawer
        driver={activeDriver}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onSuccess={() => refetch()}
      />
    </div>
  )
}
