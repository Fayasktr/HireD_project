import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, Wallet, Calendar, MapPin, Route } from 'lucide-react'
import { Link, generatePath, useLocation, useParams } from 'react-router-dom'
import { Alert, Badge, Button, Select, Spinner } from '@/Components/Ui'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useMonthlyDriverPayoutDetail } from '@/Features/Payroll/Hooks/UsePayrollQueries'
import { formatCurrency, formatPeriodHuman } from '@/Features/Payroll/Utils/Formatters'
import { useTripsList } from '@/Features/Trips/Hooks/UseTripQueries'
import { DRIVERS, PAYROLL_MONTHLY_DRIVER, TRIPS } from '@/Lib/Constants'
import { useDriverDetail } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { DriverProfile } from '@/Features/Drivers/Components/DriverProfile'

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
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
            <Route className="w-4 h-4" />
          </div>
          <div>
            <h2 id="driver-trips" className="text-sm font-bold text-text tracking-tight">Trip history</h2>
            <p className="text-[11px] text-text-muted">All trips assigned to this driver.</p>
          </div>
        </div>
        <div className="w-48">
          <Select
            size="sm"
            value={cancelled ? 'cancelled' : 'current'}
            onChange={(val) => {
              setCancelled(val === 'cancelled')
              setPage(1)
            }}
            options={[
              { value: 'current', label: 'Current and completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {trips.isPending && <Spinner ariaLabel="Loading driver trips" />}
      {trips.isError && <LoadError title="Could not load trips" retry={() => void trips.refetch()} />}
      {trips.data?.data.length === 0 && <p className="text-sm text-text-muted">No trips found.</p>}
      {!!trips.data?.data.length && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table aria-label="Driver trips" className="w-full min-w-[36rem] text-left text-xs sm:text-sm">
            <thead className="bg-page/70 border-b border-border text-text-muted text-xs">
              <tr>
                <th scope="col" className="py-3 px-4 font-semibold">Trip</th>
                <th scope="col" className="py-3 px-4 font-semibold">Scheduled (IST)</th>
                <th scope="col" className="py-3 px-4 font-semibold">Route</th>
                <th scope="col" className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {trips.data.data.map((trip) => (
                <tr key={trip.id} className="hover:bg-page/40 transition-colors">
                  <td className="whitespace-nowrap py-3.5 px-4">
                    <Link to={`${TRIPS}/${trip.id}`} className={`${linkClass} font-mono text-xs`}>
                      {trip.tripCode || 'View trip'} <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </td>
                  <td className="whitespace-nowrap py-3.5 px-4 text-text tabular-nums text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                      {formatTripDate(trip.scheduledDatetime)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-text text-xs">
                    <div className="flex items-start gap-1.5 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{trip.pickupAddress || '—'}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-text-muted mt-0.5 pl-5">
                      <span>{trip.dropAddress || '—'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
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
  const location = useLocation()
  const backTarget = (location.state as { from?: string } | null)?.from || DRIVERS
  const { can, canAny } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const { data: driver, isPending, isError, refetch } = useDriverDetail(driverId)
  const canViewPayroll = canViewPrices && can('payroll:view')
  const month = new Date().toISOString().slice(0, 7)
  const payout = useMonthlyDriverPayoutDetail(canViewPayroll && driver ? driver.id : '', month)

  return (
    <div className="space-y-5">
      <Link to={backTarget} className={`${linkClass} text-sm`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Fleet Directory
      </Link>
      {isPending && <Spinner ariaLabel="Loading driver profile" />}
      {isError && <LoadError title="Could not load driver profile" retry={() => void refetch()} />}
      {driver && !isError && (
        <DriverProfile key={driverId} driver={driver}>
          {canViewPrices && (driver.driverType === 'SALARIED' || canViewPayroll) && (
            <section className="rounded-2xl border border-border bg-gradient-to-r from-surface via-surface to-info-bg/70 p-5 shadow-2xs" aria-labelledby="driver-pay">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="driver-pay" className="text-sm font-bold text-text tracking-tight">Compensation</h2>
                    <p className="text-[11px] text-text-muted">Earnings and payout configuration for this driver.</p>
                  </div>
                </div>

                <dl className="flex flex-wrap items-center gap-x-8 gap-y-3">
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
                  <div className="min-w-0">
                    <dt className="text-xs text-text-muted">Payout Model</dt>
                    <dd className="mt-1">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info-bg text-primary border border-info-border">
                        {driver.driverType === 'SALARIED'
                          ? 'Salaried + %'
                          : driver.driverType === 'OUTSOURCED'
                            ? 'Outsourced / Partner'
                            : driver.driverType === 'COMMISSION_PART_TIME'
                              ? 'Commission (Part-Time)'
                              : 'Commission (Full-Time)'}
                      </span>
                    </dd>
                  </div>
                </dl>

                {canViewPayroll && (
                  <Link
                    to={`${generatePath(PAYROLL_MONTHLY_DRIVER, { driverId })}?month=${month}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-text hover:border-primary/40 hover:text-primary transition-colors shadow-2xs shrink-0"
                  >
                    <ArrowUpRight size={14} aria-hidden="true" />
                    View monthly payroll
                  </Link>
                )}
              </div>
              {canViewPayroll && payout.isPending && <Spinner ariaLabel="Loading driver earnings" className="mt-3" />}
              {canViewPayroll && payout.isError && (
                <LoadError title="Could not load trip earnings" retry={() => void payout.refetch()} />
              )}
            </section>
          )}
          {canAny(['trips:view', 'trip_logs:view']) && <DriverTrips driverId={driverId} />}
        </DriverProfile>
      )}
    </div>
  )
}
