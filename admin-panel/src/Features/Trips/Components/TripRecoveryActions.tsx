import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { MoreVertical } from 'lucide-react'
import { Alert } from '@/Components/Ui/Alert'
import { Button } from '@/Components/Ui/Button'
import { Modal } from '@/Components/Ui/Modal'
import { toast } from '@/Store/UseToastStore'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { tripsApi } from '../Api/TripsApi'
import { TRIP_QUERY_KEYS } from '../Hooks/UseTripQueries'
import type { Trip } from '../Types'

const actions = {
  interrupt: 'Interrupt trip',
  fail: 'Mark trip failed',
  cancel: 'Cancel trip',
  recover: 'Assign replacement driver',
  'cancel-order': 'Cancel booking',
  'replace-vehicle': 'Replace vehicle',
  'regenerate-otp': 'Regenerate delivery OTP',
} as const

type Action = keyof typeof actions

const cargoStatuses = ['DAMAGED', 'LOST', 'TOTAL_LOSS', 'SALVAGED']
const dispositions = ['WEATHER', 'VEHICLE_ISSUE', 'CLIENT_REQUEST', 'ACCIDENT', 'DRIVER_UNAVAILABLE', 'OPERATIONAL_HALT']

export interface TripExtraMenuAction {
  key: string
  label: string
  disabled?: boolean
  onClick: () => void
}

export function TripRecoveryActions({
  trip,
  extraActions = [],
  showRecoveryActions = true,
}: {
  trip: Trip
  extraActions?: TripExtraMenuAction[]
  showRecoveryActions?: boolean
}) {
  const [action, setAction] = useState<Action | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const mutation = useMutation({
    mutationFn: ({ operation, payload }: {
      operation: Action
      payload: Record<string, string | number | boolean>
    }) => tripsApi.runRecovery(trip.id, operation, payload, trip.orderId),
    onSuccess: async ({ rescueTripId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['order-recovery-history'] }),
      ])
      if (action === 'regenerate-otp') toast.success('Delivery OTP regenerated.')
      setAction(null)
      if (rescueTripId) navigate(`/trips/${rescueTripId}`)
    },
  })
  const candidates = useQuery({
    queryKey: ['trip-recovery-drivers', trip.id, trip.pickupRegionId],
    queryFn: () => orderApi.getSuggestedDrivers({ regionId: trip.pickupRegionId ?? undefined }),
    enabled: action === 'recover',
    select: (drivers) => drivers.filter((driver) =>
      driver.id !== trip.driverId && driver.isSelectable && !driver.requiresOverride && !driver.conflictTrip
    ),
  })

  const vehicles = useQuery({
    queryKey: ['trip-replacement-vehicles', trip.id],
    queryFn: () => tripsApi.listReplacementVehicles(trip.id),
    enabled: action === 'replace-vehicle',
  })

  const status = trip.operationalStatus
  const inTransit = status === 'ONGOING'
  const interrupted = status === 'INTERRUPTED'
  const ended = status === 'FAILED' || status === 'CANCELLED'
  const bookingOpen = Boolean(trip.orderId && trip.entityType !== 'B2C' &&
    ['DRIVER_ASSIGNED', 'ONGOING'].includes(trip.orderStatus ?? ''))
  const eligibleActions: Action[] = []
  if (inTransit) eligibleActions.push('interrupt')
  if (inTransit || interrupted) eligibleActions.push('fail')
  if (inTransit || interrupted || status === 'ASSIGNED') eligibleActions.push('cancel')
  if (bookingOpen && inTransit) eligibleActions.push('replace-vehicle')
  if (bookingOpen && trip.otpRequired !== false && (inTransit || status === 'ASSIGNED')) eligibleActions.push('regenerate-otp')
  if (bookingOpen && (ended || (interrupted && trip.requiresRescueDriver))) eligibleActions.push('recover')
  if (bookingOpen && ended) eligibleActions.push('cancel-order')
  const recoveryItems = showRecoveryActions && !trip.recoveryOrderId ? eligibleActions : []
  const totalMenuCount = recoveryItems.length + extraActions.length

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [menuOpen])

  if (!totalMenuCount && !action) return null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || mutation.isPending) return
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form) as Record<string, string | number | boolean>
    if (action === 'interrupt' && trip.entityType === 'B2C') payload.requiresRescueDriver = false
    mutation.mutate({ operation: action, payload })
  }

  return (
    <>
      {totalMenuCount > 0 && (
        <div ref={menuRef} className="relative">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Trip actions"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="px-2.5 cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </Button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-56 rounded-xl border border-border bg-surface shadow-lg py-1.5 z-30"
            >
              {recoveryItems.map((operation) => (
                <button
                  key={operation}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    mutation.reset()
                    setAction(operation)
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-text hover:bg-page transition-colors cursor-pointer"
                >
                  {operation === 'recover' ? (ended ? 'Rebook order' : 'Launch rescue') : actions[operation]}
                </button>
              ))}
              {extraActions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    if (item.disabled) return
                    setMenuOpen(false)
                    item.onClick()
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-text hover:bg-page transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {action && (
        <Modal isOpen onClose={() => !mutation.isPending && setAction(null)} title={actions[action]}>
          <form key={action} onSubmit={submit} className="space-y-4">
            {mutation.isError && <Alert variant="error">{mutation.error.message}</Alert>}
            {action === 'recover' && (
              <label className="block text-sm font-medium">
                Replacement driver
                <select name="rescueDriverId" required defaultValue="" className="mt-1 w-full rounded border border-border bg-surface p-2">
                  <option value="">{candidates.isPending ? 'Loading drivers…' : 'Select an available driver'}</option>
                  {candidates.data?.map((driver) => (
                    <option key={driver.id} value={driver.id}>{driver.fullName} · {driver.driverCode}</option>
                  ))}
                </select>
              </label>
            )}
            {action === 'replace-vehicle' && (
              <label className="block text-sm font-medium">
                Replacement vehicle
                <select name="newVehicleId" required defaultValue="" className="mt-1 w-full rounded border border-border bg-surface p-2">
                  <option value="">{vehicles.isPending ? 'Loading vehicles…' : 'Select a vehicle'}</option>
                  {vehicles.data?.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>{vehicle.registrationNumber} · {vehicle.makeAndModel}</option>
                  ))}
                </select>
                {vehicles.isError && <span className="text-rose-600">Could not load replacement vehicles.</span>}
              </label>
            )}
            {(action === 'cancel' || action === 'fail') && (
              <label className="block text-sm font-medium">
                {action === 'cancel' ? 'Disposition' : 'Cargo status'}
                <select name={action === 'cancel' ? 'dispositionCode' : 'cargoStatus'} required defaultValue="" className="mt-1 w-full rounded border border-border bg-surface p-2">
                  <option value="">Select an option</option>
                  {(action === 'cancel' ? dispositions : cargoStatuses).map((code) => (
                    <option key={code} value={code}>{code.toLowerCase().replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-sm font-medium">
              {action === 'cancel' ? 'Notes (optional)' : 'Reason'}
              <textarea
                name={action === 'cancel' || action === 'recover' ? 'notes' : 'reason'}
                required={action !== 'cancel'}
                minLength={action === 'replace-vehicle' ? 10 : 5}
                maxLength={500}
                className="mt-1 w-full rounded border border-border p-2"
              />
            </label>
            <Button type="submit" disabled={mutation.isPending || (action === 'recover' && !candidates.data?.length) || (action === 'replace-vehicle' && !vehicles.data?.length)}>
              {mutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </form>
        </Modal>
      )}
    </>
  )
}
