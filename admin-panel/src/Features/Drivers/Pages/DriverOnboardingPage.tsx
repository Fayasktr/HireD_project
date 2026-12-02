import { Fragment, useState } from 'react'
import { ChevronLeft, ChevronRight, FileCheck2, Search, SlidersHorizontal, X } from 'lucide-react'
import { Alert } from '@/Components/Ui/Alert'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { RegionFilterDropdown } from '@/Components/Ui/RegionFilterDropdown'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { DriverOnboardingDrawer } from '@/Features/Drivers/Components/DriverOnboardingDrawer'
import {
  DriverOnboardingFilterDrawer,
  type DriverOnboardingFilterValues,
} from '@/Features/Drivers/Components/DriverOnboardingFilterDrawer'
import { DriverOnboardingMetricsCards } from '@/Features/Drivers/Components/DriverOnboardingMetricsCards'
import { DriverOnboardingCards } from '@/Features/Drivers/Components/DriverOnboardingCards'
import { STATUS_FILTER_OPTIONS } from '@/Features/Drivers/Constants/FilterOptions'
import { useOnboardingApplications } from '@/Features/Drivers/Hooks/UseDriverQueries'
import type { Driver } from '@/Features/Drivers/Types'
import { useDebounce } from '@/Hooks/UseDebounce'

const DEFAULT_FILTERS: DriverOnboardingFilterValues = { status: 'ALL', limit: 12 }

export function DriverOnboardingPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const querySearch = useDebounce(search.trim(), 300)
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([])
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const admin = useAuthStore((state) => state.admin)
  const isSuperAdmin = Boolean(admin?.isSuperAdmin || admin?.role?.toUpperCase() === 'SUPER_ADMIN')
  const regionIds = isSuperAdmin ? selectedRegionIds : []
  const { limit, status } = filters

  const { data, isLoading, isError, isFetching, refetch } = useOnboardingApplications({
    page,
    limit,
    search: querySearch || undefined,
    status: status !== 'ALL' ? status : undefined,
    regions: regionIds.length ? regionIds.join(',') : undefined,
  })

  const drivers = data?.items ?? []
  const total = data?.pagination.total ?? 0
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1)
  if (data && page > totalPages) setPage(totalPages)

  const updateSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }
  const updateRegions = (ids: string[]) => {
    setSelectedRegionIds(ids)
    setPage(1)
  }
  const applyFilters = (values: DriverOnboardingFilterValues) => {
    setFilters(values)
    setPage(1)
  }
  const clearAll = () => {
    updateSearch('')
    updateRegions([])
    applyFilters(DEFAULT_FILTERS)
  }

  const filtersApplied = status !== 'ALL' || regionIds.length > 0
  const canClear = Boolean(search.trim()) || filtersApplied || limit !== DEFAULT_FILTERS.limit
  const waitingForSearch = search.trim() !== querySearch
  const loading = isLoading || waitingForSearch
  const chips = [
    { label: `Status: ${STATUS_FILTER_OPTIONS.find((option) => option.value === status)?.label}`, visible: status !== 'ALL', clear: () => applyFilters({ ...filters, status: 'ALL' }) },
    { label: `Regions: ${regionIds.length} selected`, visible: regionIds.length > 0, clear: () => updateRegions([]) },
    { label: `Per Page: ${limit}`, visible: limit !== DEFAULT_FILTERS.limit, clear: () => applyFilters({ ...filters, limit: DEFAULT_FILTERS.limit }) },
  ].filter((chip) => chip.visible)

  return (
    <div className="space-y-4">
      <DriverOnboardingMetricsCards
        summary={loading ? undefined : data?.summary}
        activeStatus={status}
        onSelectStatus={(nextStatus) => applyFilters({ ...filters, status: nextStatus })}
      />

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Input
            value={search}
            onChange={(event) => updateSearch(event.target.value)}
            aria-label="Search onboarding applicants"
            maxLength={100}
            placeholder="Search by code, name, phone, or email…"
            leftIcon={<Search className="size-4" aria-hidden="true" />}
            rightElement={search && (
              <button type="button" onClick={() => updateSearch('')} aria-label="Clear search" className="rounded p-1 hover:bg-page">
                <X className="size-4" />
              </button>
            )}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <RegionFilterDropdown selectedRegionIds={regionIds} onChange={updateRegions} ariaLabel="Filter applicants by region" />
          )}
          <Button variant="outline" size="sm" onClick={() => setFiltersOpen(true)} aria-label="Filter applications">
            <SlidersHorizontal className="size-4" /> Filters
          </Button>
        </div>
      </div>

      {canClear && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {chips.map(({ label, clear }) => (
            <button key={label} type="button" onClick={clear} aria-label={`Remove ${label}`} className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 font-medium text-primary">
              {label} <X className="size-3" aria-hidden="true" />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="rounded px-2 py-1 font-medium text-text-muted hover:text-primary">
            Clear all
          </button>
        </div>
      )}

      {isError && !waitingForSearch && (
        <Alert variant="error" title="Couldn’t load onboarding applications">
          <p>{data ? 'The list shows the last results loaded.' : 'Try again to load the applicant queue.'}</p>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()} className="mt-2">Retry</Button>
        </Alert>
      )}

      {loading ? (
        <div role="status" className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-text-muted">
          Loading onboarding applications…
        </div>
      ) : drivers.length > 0 ? (
        <DriverOnboardingCards drivers={drivers} onSelectDriver={setSelectedDriver} />
      ) : !isError && (
        <div className="rounded-xl border border-border bg-surface px-4 py-10 text-center">
          <FileCheck2 className="mx-auto mb-2 size-6 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-text">
            {querySearch || filtersApplied ? 'No matching applications' : 'No onboarding applications yet'}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {querySearch || filtersApplied ? 'Change the search or clear filters to see more applicants.' : 'New applications will appear here when drivers register.'}
          </p>
          {(querySearch || filtersApplied) && (
            <Button variant="outline" size="sm" onClick={clearAll} className="mt-3">Clear search and filters</Button>
          )}
        </div>
      )}

      {!loading && drivers.length > 0 && (
        <nav aria-label="Applicant pages" data-testid="onboarding-pagination" className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <p>Showing {(page - 1) * limit + 1}–{(page - 1) * limit + drivers.length} of {total} applicants</p>
          <div className="flex flex-wrap items-center gap-1">
            <Button variant="secondary" size="sm" disabled={page <= 1 || isFetching} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <ChevronLeft className="size-4" /> Previous
            </Button>
            <PageNumbers page={page} totalPages={totalPages} onSelect={setPage} />
            <Button variant="secondary" size="sm" disabled={page >= totalPages || isFetching} onClick={() => setPage(page + 1)} aria-label="Next page">
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </nav>
      )}

      <DriverOnboardingFilterDrawer
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={applyFilters}
      />
      <DriverOnboardingDrawer
        key={selectedDriver?.id}
        driver={drivers.find((driver) => driver.id === selectedDriver?.id) ?? selectedDriver}
        isOpen={Boolean(selectedDriver)}
        onClose={() => setSelectedDriver(null)}
      />
    </div>
  )
}

function PageNumbers({ page, totalPages, onSelect }: { page: number; totalPages: number; onSelect: (page: number) => void }) {
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b)

  return pages.map((value, index) => (
    <Fragment key={value}>
      {index > 0 && value - pages[index - 1] > 1 && <span aria-hidden="true">…</span>}
      <Button
        variant={value === page ? 'primary' : 'ghost'}
        size="sm"
        onClick={() => onSelect(value)}
        aria-label={`Page ${value}`}
        aria-current={value === page ? 'page' : undefined}
      >
        {value}
      </Button>
    </Fragment>
  ))
}
