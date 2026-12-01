import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/Store/UseToastStore'
import {
  usePendingExpenses,
  useReviewExpense,
} from '../Hooks/UsePayrollQueries'
import { MonthlyDriverPayoutsDesk } from '../Components/MonthlyDriverPayoutsDesk'
import { ExpenseAuditDesk } from '../Components/ExpenseAuditDesk'
import { DriverPayoutChartEditor } from '../Components/DriverPayoutChartEditor'
import { PayrollTabs, type PayrollTabType } from '../Components/PayrollTabs'

export function PayrollPage() {
  const { role } = usePermission()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const currentTab: PayrollTabType =
    rawTab === 'expenses'
      ? 'expenses'
      : rawTab === 'driver-rate-chart'
      ? 'driver-rate-chart'
      : 'monthly-payouts'

  const handleTabChange = (newTab: PayrollTabType) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (newTab === 'monthly-payouts') {
        next.delete('tab')
      } else {
        next.set('tab', newTab)
      }
      return next
    })
  }

  // Queries (only active when expense audit tab is selected)
  const { data: expenses = [], isLoading: isExpensesLoading } = usePendingExpenses(
    undefined,
    undefined,
    {
      enabled: currentTab === 'expenses',
    }
  )

  // Mutations
  const reviewExpenseMutation = useReviewExpense()

  return (
    <div className="space-y-6">
      {/* Top Navigation Tabs */}
      <PayrollTabs
        activeTab={currentTab}
        onChange={handleTabChange}
        pendingExpensesCount={expenses.length}
      />

      {currentTab === 'expenses' ? (
        <ExpenseAuditDesk
          expenses={expenses}
          isLoading={isExpensesLoading}
          onReviewExpense={async (id, payload) => {
            try {
              await reviewExpenseMutation.mutateAsync({ id, payload })
              toast.success(
                payload.decision === 'APPROVED'
                  ? 'Driver expense claim approved'
                  : 'Driver expense claim rejected'
              )
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Failed to review expense')
              throw err
            }
          }}
          isReviewing={reviewExpenseMutation.isPending}
          canReview={role !== 'LEAD_HEAD'}
        />
      ) : currentTab === 'driver-rate-chart' ? (
        <DriverPayoutChartEditor />
      ) : (
        /* Default view for /payroll is the Monthly Driver Payouts Desk */
        <MonthlyDriverPayoutsDesk />
      )}
    </div>
  )
}
