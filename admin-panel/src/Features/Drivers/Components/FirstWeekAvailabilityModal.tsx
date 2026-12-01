import React, { useState } from 'react'
import { Calendar } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { useSetFirstWeekAvailability } from '../Hooks/UseDriverQueries'

interface FirstWeekAvailabilityModalProps {
  isOpen: boolean
  driverId: string
  driverName: string
  onClose: () => void
  onSaved?: () => void
}

interface DayEntry {
  date: string
  available: boolean
}

const buildNextSevenIstDays = (): DayEntry[] => {
  const istFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const todayIst = istFormatter.format(new Date())
  const [year, month, day] = todayIst.split('-').map(Number)

  return Array.from({ length: 7 }, (_, index) => {
    const nextDate = new Date(Date.UTC(year, month - 1, day + index + 1))
    return {
      date: nextDate.toISOString().slice(0, 10),
      available: true,
    }
  })
}

export const FirstWeekAvailabilityModal: React.FC<FirstWeekAvailabilityModalProps> = ({
  isOpen,
  driverId,
  driverName,
  onClose,
  onSaved,
}) => {
  const [days, setDays] = useState<DayEntry[]>(() => buildNextSevenIstDays())
  const [prevModalKey, setPrevModalKey] = useState(() => `${driverId}:${isOpen}`)
  const currentModalKey = `${driverId}:${isOpen}`
  if (prevModalKey !== currentModalKey) {
    setPrevModalKey(currentModalKey)
    if (isOpen) {
      setDays(buildNextSevenIstDays())
    }
  }
  const firstWeekMutation = useSetFirstWeekAvailability()

  const handleToggleDay = (index: number) => {
    setDays((prev) =>
      prev.map((entry, idx) =>
        idx === index ? { ...entry, available: !entry.available } : entry
      )
    )
  }

  const handleSave = async () => {
    try {
      await firstWeekMutation.mutateAsync({
        driverId,
        entries: days.map((entry) => ({
          forDate: entry.date,
          available: entry.available,
        })),
      })
      toast.success(`First-week availability configured for ${driverName}.`)
      onSaved?.()
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save first-week schedule.'))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Configure First-Week Availability"
      description={`Set the initial 7-day operational schedule for ${driverName}.`}
      className="max-w-lg p-5"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center gap-2 rounded-xl bg-purple-50/70 border border-purple-200/80 px-3 py-2 text-primary-dark">
          <Calendar className="w-4 h-4 text-primary shrink-0" />
          <span>Next 7 days (IST) starting tomorrow. Drivers see this schedule in the Driver App.</span>
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto p-1 divide-y divide-border/50">
          {days.map((item, idx) => (
            <div key={item.date} className="pt-2 first:pt-0 flex items-center justify-between">
              <span className="font-mono text-text font-medium">{item.date}</span>
              <button
                type="button"
                onClick={() => handleToggleDay(idx)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  item.available
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {item.available ? 'Available (Yes)' : 'Off-Duty (No)'}
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={firstWeekMutation.isPending}
          >
            Skip for Now
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={firstWeekMutation.isPending}
            onClick={handleSave}
            className="text-xs"
          >
            {firstWeekMutation.isPending ? 'Saving...' : 'Save First-Week Schedule'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
