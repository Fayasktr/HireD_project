import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Drawer } from '@/Components/Ui/Drawer'
import { Select } from '@/Components/Ui/Select'
import { LIMIT_FILTER_OPTIONS, STATUS_FILTER_OPTIONS } from '@/Features/Drivers/Constants/FilterOptions'

export interface DriverOnboardingFilterValues {
  status: string
  limit: number
}

interface DriverOnboardingFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverOnboardingFilterValues
  onApply: (filters: DriverOnboardingFilterValues) => void
}

export function DriverOnboardingFilterDrawer({ isOpen, ...props }: DriverOnboardingFilterDrawerProps) {
  return isOpen ? <FilterDrawerContent {...props} /> : null
}

function FilterDrawerContent({ onClose, filters, onApply }: Omit<DriverOnboardingFilterDrawerProps, 'isOpen'>) {
  const [draft, setDraft] = useState(filters)
  const status = STATUS_FILTER_OPTIONS.find((option) => option.value === draft.status)

  return (
    <Drawer isOpen onClose={onClose} ariaLabel="Filter applications">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6">
        <h2 className="text-base font-semibold text-text">Filter Applications</h2>
        <Button variant="ghost" size="sm" aria-label="Close filter drawer" onClick={onClose}>
          <X className="size-5" />
        </Button>
      </div>

      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault()
          onApply(draft)
          onClose()
        }}
      >
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          <div>
            <label htmlFor="filter-status-select" className="mb-1.5 block text-sm font-medium text-text">
              Application Status
            </label>
            <Select
              id="filter-status-select"
              helperText={status?.description}
              options={STATUS_FILTER_OPTIONS}
              value={draft.status}
              onChange={(value) => setDraft({ ...draft, status: value })}
            />
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-text">Applicants Per Page</legend>
            <div className="grid grid-cols-4 gap-2">
              {LIMIT_FILTER_OPTIONS.map((limit) => (
                <Button
                  key={limit}
                  type="button"
                  aria-pressed={draft.limit === limit}
                  variant={draft.limit === limit ? 'primary' : 'outline'}
                  onClick={() => setDraft({ ...draft, limit })}
                >
                  {limit}
                </Button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-6">
          <Button type="button" variant="outline" onClick={() => setDraft({ status: 'ALL', limit: 12 })} disabled={draft.status === 'ALL' && draft.limit === 12}>
            Reset Filters
          </Button>
          <Button type="submit">Apply Filters</Button>
        </div>
      </form>
    </Drawer>
  )
}
