import { useState } from 'react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link, generatePath, useParams } from 'react-router-dom'
import { Alert, Badge, Button, Spinner } from '@/Components/Ui'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useMonthlyDriverPayoutDetail } from '@/Features/Payroll/Hooks/UsePayrollQueries'
import { formatCurrency, formatPeriodHuman } from '@/Features/Payroll/Utils/Formatters'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { useTripsList } from '@/Features/Trips/Hooks/UseTripQueries'
import { DRIVERS, PAYROLL_MONTHLY_DRIVER, TRIPS } from '@/Lib/Constants'
import { useDriverDetail } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { getDriverRegionNames } from '@/Features/Drivers/Utils/DriverRegionUtils'

const driverTypeLabels: Record<string, string> = {
  SALARIED: 'Salaried',
  COMMISSION: 'Commission',
  COMMISSION_FULL_TIME: 'Commission (Full-Time)',
  COMMISSION_PART_TIME: 'Commission (Part-Time)',
  OUTSOURCED: 'Outsourced',
}

const tripDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatTripDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : tripDate.format(date)
}

const panelClass = 'rounded-2xl border border-border bg-surface p-5 shadow-2xs'
const linkClass = 'inline-flex items-center gap-1.5 font-semibold text-primary hover:underline'

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-text">{value || '—'}</dd>
    </div>
  )
}

function LoadError({ title, retry }: { title: string; retry: () => void }) {
  return (
    <Alert variant="error" title={title}>
      <Button variant="outline" size="sm" className="mt-2" onClick={retry}>Retry</Button>
    </Alert>
  )
}

function DriverTrips({ driverId }: { driverId: string }) {
  const [page, setPage] = useState(1)
  const [cancelled, setCancelled] = useState(false)
  const trips = useTripsList({
    driverId,
    status: cancelled ? 'CANCELLED' : undefined,
    includeCompleted: !cancelled,
    page,
    limit: 15,
  })
  const totalPages = trips.data ? Math.max(1, Math.ceil(trips.data.total / trips.data.limit)) : 0

  return (
    <section className={panelClass} aria-labelledby="driver-trips">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="driver-trips" className="font-semibold text-text">Trip history</h2>
        <select
          aria-label="Trip status"
          value={cancelled ? 'cancelled' : 'current'}
          onChange={(event) => {
            setCancelled(event.target.value === 'cancelled')
            setPage(1)
          }}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="current">Current and completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {trips.isPending && <Spinner ariaLabel="Loading driver trips" />}
      {trips.isError && <LoadError title="Could not load trips" retry={() => void trips.refetch()} />}
      {trips.data?.data.length === 0 && <p className="text-sm text-text-muted">No trips found.</p>}
      {!!trips.data?.data.length && (
        <div className="overflow-x-auto">
          <table aria-label="Driver trips" className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-y border-border text-text-muted">
              <tr>
                <th scope="col" className="py-3 pr-4 font-medium">Trip</th>
                <th scope="col" className="py-3 pr-4 font-medium">Scheduled (IST)</th>
                <th scope="col" className="py-3 pr-4 font-medium">Route</th>
                <th scope="col" className="py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {trips.data.data.map((trip) => (
                <tr key={trip.id}>
                  <td className="whitespace-nowrap py-3 pr-4">
                    <Link to={`${TRIPS}/${trip.id}`} className={linkClass}>
                      {trip.tripCode || 'View trip'} <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4 text-text">{formatTripDate(trip.scheduledDatetime)}</td>
                  <td className="py-3 pr-4 text-text">
                    <div>{trip.pickupAddress || '—'}</div>
                    <div className="text-text-muted">{trip.dropAddress || '—'}</div>
                  </td>
                  <td className="py-3">
                    <Badge variant={trip.status === 'COMPLETED' ? 'success' : 'neutral'}>
                      {trip.status === 'STARTED' ? 'In progress' : trip.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-text-muted">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </section>
  )
}

export function DriverDetailPage() {
  const { driverId = '' } = useParams()
  const { can, canAny } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const { data: driver, isPending, isError, refetch } = useDriverDetail(driverId)
  const { data: regions } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const canViewPayroll = canViewPrices && can('payroll:view')
  const month = new Date().toISOString().slice(0, 7)
  const payout = useMonthlyDriverPayoutDetail(canViewPayroll && driver ? driver.id : '', month)

  return (
    <div className="space-y-5">
      <Link to={DRIVERS} className={`${linkClass} text-sm`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Fleet Directory
      </Link>
      {isPending && <Spinner ariaLabel="Loading driver profile" />}
      {isError && <LoadError title="Could not load driver profile" retry={() => void refetch()} />}
      {driver && !isError && (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className={panelClass} aria-labelledby="driver-name">
              <div className="flex items-center gap-3">
                {driver.profileImageUrl && <img src={driver.profileImageUrl} alt="" className="size-12 rounded-xl object-cover" />}
                <div>
                  <h2 id="driver-name" className="text-xl font-bold text-text">{driver.fullName}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm text-text-muted">{driver.driverCode}</span>
                    <Badge variant={driver.status === 'ACTIVE' ? 'active' : 'neutral'}>{driver.status.replaceAll('_', ' ')}</Badge>
                  </div>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4">
                <Field label="Phone" value={driver.phone} />
                <Field label="Email" value={driver.email} />
                <Field label="Operating regions" value={getDriverRegionNames(driver, regions?.items).join(', ')} />
                <Field label="Driver type" value={driverTypeLabels[driver.driverType ?? '']} />
              </dl>
            </section>

            {canViewPrices && (driver.driverType === 'SALARIED' || canViewPayroll) && (
              <section className={panelClass} aria-labelledby="driver-pay">
                <h2 id="driver-pay" className="font-semibold text-text">Compensation</h2>
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  {driver.driverType === 'SALARIED' && (
                    <>
                      <Field label="Fixed monthly salary" value={formatCurrency(driver.monthlySalary ?? null)} />
                      {driver.salaryPayoutPercent != null && (
                        <Field label="Salaried trip payout rate" value={`${Number(driver.salaryPayoutPercent)}%`} />
                      )}
                    </>
                  )}
                  {payout.data && !payout.isError && (
                    <Field label={`Trip earnings · ${formatPeriodHuman(month)}`} value={formatCurrency(payout.data.totalTripEarnings)} />
                  )}
                </dl>
                {canViewPayroll && payout.isPending && <Spinner ariaLabel="Loading driver earnings" className="mt-3" />}
                {canViewPayroll && payout.isError && (
                  <LoadError title="Could not load trip earnings" retry={() => void payout.refetch()} />
                )}
                {canViewPayroll && (
                  <Link to={`${generatePath(PAYROLL_MONTHLY_DRIVER, { driverId })}?month=${month}`} className={`${linkClass} mt-4 text-sm`}>
                    View monthly payroll <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </section>
            )}
          </div>
          {canAny(['trips:view', 'trip_logs:view']) && <DriverTrips key={driverId} driverId={driverId} />}
        </>
      )}
    </div>
  )
}
