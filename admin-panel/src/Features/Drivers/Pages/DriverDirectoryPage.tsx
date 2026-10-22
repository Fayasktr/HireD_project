import React, { useState } from 'react'
import { Search, RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { DriversMetricsCards } from '../Components/DriversMetricsCards'
import { DriversTable } from '../Components/DriversTable'
import { DriverDetailDrawer } from '../Components/DriverDetailDrawer'
import { useDrivers } from '../Hooks/UseDriverQueries'
import type { Driver } from '../Types'

export const DriverDirectoryPage: React.FC = () => {
  const [search, setSearch] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL')
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)

  const { data, isLoading, refetch, isFetching } = useDrivers({
    search: search.trim() || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    vehicleType: vehicleFilter !== 'ALL' ? vehicleFilter : undefined,
  })

  const drivers = data?.items || []
  const activeDriver = drivers.find((d) => d.id === selectedDriver?.id) || selectedDriver
  const summary = data?.summary || {
    totalDrivers: 0,
    activeCount: 0,
    suspendedCount: 0,
    inReviewCount: 0,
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
    { id: 'ALL', label: 'All Fleet' },
    { id: 'ACTIVE', label: 'Active Drivers' },
    { id: 'SUSPENDED', label: 'Suspended' },
  ]

  const vehicleOptions = [
    { value: 'ALL', label: 'All Vehicle Types' },
    { value: 'SUV_XL', label: 'SUV / XL' },
    { value: 'SEDAN', label: 'Sedan' },
    { value: 'HATCHBACK', label: 'Hatchback' },
    { value: 'VAN', label: 'Van / Traveller' },
    { value: 'LUXURY', label: 'Luxury' },
  ]

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Driver Fleet Directory</h1>
          <p className="text-xs text-text-muted mt-1">
            Monitor active fleet drivers, inspect performance profiles, check availability calendars, and manage account governance.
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
      <DriversMetricsCards
        summary={summary}
        activeTab={statusFilter}
        onSelectTab={(tab) => setStatusFilter(tab)}
      />

      {/* Filter Controls & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-3.5 rounded-2xl border border-border shadow-2xs">
          {/* Status Tabs */}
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

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {/* Vehicle Type Dropdown */}
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full sm:w-44 bg-surface border border-border rounded-xl px-3 py-2 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
            >
              {vehicleOptions.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>

            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, name, plate..."
                className="pl-10 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Fleet Cards */}
        <DriversTable
          drivers={drivers}
          isLoading={isLoading}
          onSelectDriver={handleSelectDriver}
        />
      </div>

      {/* 360 Detail Drawer */}
      <DriverDetailDrawer
        driver={activeDriver}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onSuccess={() => refetch()}
      />
    </div>
  )
}
