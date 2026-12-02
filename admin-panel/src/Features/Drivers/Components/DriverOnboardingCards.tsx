import { ArrowRight, CalendarDays, ClipboardCheck, FileText, MapPin, Upload } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { formatDriverRegions } from '@/Features/Drivers/Utils/DriverRegionUtils'
import { formatOnboardingDate, getOnboardingNextAction } from '@/Features/Drivers/Utils/OnboardingReview'
import type { Driver } from '@/Features/Drivers/Types'

interface DriverOnboardingCardsProps {
  drivers: Driver[]
  onSelectDriver: (driver: Driver) => void
}

export function DriverOnboardingCards({ drivers, onSelectDriver }: DriverOnboardingCardsProps) {
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })

  return (
    <div className="@container">
      <ul
        role="list"
        aria-label="Onboarding applicants"
        data-testid="onboarding-list"
        className="grid grid-cols-1 gap-4 @min-[34rem]:grid-cols-2 @min-[62rem]:grid-cols-3"
      >
        {drivers.map((driver) => {
          const nextAction = getOnboardingNextAction(driver)
          const isStaffAction = nextAction.actor === 'Staff'
          const actionLabel = isStaffAction ? 'Review KYC' : 'View KYC'
          const ActionIcon = nextAction.actor === 'Driver' ? Upload : ClipboardCheck
          const name = driver.fullName || driver.driverCode
          const approvedCount =
            driver.kycSummary?.approvedCount ??
            driver.documents?.filter((doc) => doc.status === 'APPROVED').length ??
            0
          const totalRequired = driver.kycSummary?.totalRequired ?? 7
          const progressPct = totalRequired > 0
            ? Math.min(100, Math.round((approvedCount / totalRequired) * 100))
            : 0

          return (
            <li key={driver.id} className="min-w-0">
              <article
                aria-label={name}
                data-testid={`applicant-card-${driver.id}`}
                className="group relative flex h-full flex-col gap-3.5 overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-2xs transition-all duration-150 hover:border-primary/35 hover:shadow-[0_8px_24px_-6px_rgba(111,39,148,0.1)]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 left-0 right-0 h-0.5 ${
                    isStaffAction
                      ? 'bg-gradient-to-r from-primary via-accent to-primary-dark'
                      : 'bg-gradient-to-r from-amber-400/80 via-amber-300/60 to-transparent'
                  }`}
                />

                {/* Header: Avatar, Name/Code, Actor Pill */}
                <div className="flex items-start gap-3">
                  <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-br from-info-bg to-primary/15 text-xs font-bold text-primary">
                    <span aria-hidden="true">
                      {driver.fullName?.trim().slice(0, 2).toUpperCase() || 'DR'}
                    </span>
                    {driver.profileImageUrl && (
                      <img
                        src={driver.profileImageUrl}
                        alt={name}
                        className="absolute inset-0 size-full object-cover"
                        onError={(event) => {
                          event.currentTarget.hidden = true
                        }}
                      />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold leading-snug text-text tracking-tight transition-colors group-hover:text-primary [overflow-wrap:anywhere]">
                      {name}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-primary/75 [overflow-wrap:anywhere]">
                      {driver.driverCode}
                    </p>
                  </div>

                  {nextAction.actor && (
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        nextAction.actor === 'Driver'
                          ? 'border-warning-border bg-warning-bg text-warning-text'
                          : 'border-info-border bg-info-bg text-info-text'
                      }`}
                    >
                      {nextAction.actor}
                    </span>
                  )}
                </div>

                {/* Next Action Callout */}
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                    isStaffAction
                      ? 'border-info-border/80 bg-info-bg/70 text-primary-dark'
                      : 'border-warning-border/80 bg-warning-bg/70 text-warning-text'
                  }`}
                >
                  <ActionIcon
                    className={`size-3.5 shrink-0 ${
                      isStaffAction ? 'text-primary' : 'text-amber-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{nextAction.label}</span>
                </div>

                {/* KYC Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-text-muted">
                      <FileText className="size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                      <span>Verification</span>
                    </span>
                    <span className="font-semibold tabular-nums text-text">
                      {approvedCount}/{totalRequired} Approved
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        approvedCount >= totalRequired
                          ? 'bg-emerald-500'
                          : approvedCount > 0
                            ? 'bg-gradient-to-r from-primary to-accent'
                            : 'bg-transparent'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Region & Date Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-text-muted">
                  <p className="flex min-w-0 flex-1 items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                    <span className="sr-only">Region </span>
                    <span className="truncate">
                      {formatDriverRegions(driver, regionsData?.items)}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 whitespace-nowrap tabular-nums">
                    <CalendarDays className="size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                    <span className="sr-only">Submitted </span>
                    <span>{formatOnboardingDate(driver.createdAt)}</span>
                  </p>
                </div>

                {/* Hairline Footer CTA */}
                <div className="mt-auto border-t border-border/70 pt-3">
                  <Button
                    variant={isStaffAction ? 'primary' : 'outline'}
                    fullWidth
                    size="sm"
                    onClick={() => onSelectDriver(driver)}
                    aria-label={`${actionLabel} for ${name}`}
                    className={
                      isStaffAction
                        ? 'h-9 rounded-xl bg-gradient-to-r from-primary to-primary-dark font-semibold shadow-2xs hover:opacity-95'
                        : 'h-9 rounded-xl border-info-border bg-info-bg/50 font-semibold text-primary hover:border-primary hover:bg-primary hover:text-white'
                    }
                  >
                    <span>{actionLabel}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    />
                  </Button>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
