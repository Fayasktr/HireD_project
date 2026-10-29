import { useSearchParams } from 'react-router-dom'
import { toast } from '@/Store/UseToastStore'
import {
  usePayrollSettings,
  useUpdatePayrollSettings,
  usePendingSettlements,
  useSettlePayouts,
  usePayoutBatches,
  usePendingExpenses,
  useReviewExpense,
  useFreezeOrderPayroll,
  useSplitOrderPayout,
} from '../Hooks/UsePayrollQueries'
import { DriverSettlementDesk } from '../Components/DriverSettlementDesk'
import { MonthlyDriverPayoutsDesk } from '../Components/MonthlyDriverPayoutsDesk'
import { ExpenseAuditDesk } from '../Components/ExpenseAuditDesk'
import { PayrollSettingsForm } from '../Components/PayrollSettingsForm'
import { MultiDriverSplitDesk } from '../Components/MultiDriverSplitDesk'
import { PayoutBatchesTable } from '../Components/PayoutBatchesTable'

export function PayrollPage() {
  const [searchParams] = useSearchParams()
  const tab = searchParams.get('tab')

  // Queries (only active when explicit legacy tab is selected)
  const { data: settings, isLoading: isSettingsLoading } = usePayrollSettings({ enabled: tab === 'settings' })
  const { data: settlements = [], isLoading: isSettlementsLoading } = usePendingSettlements(undefined, undefined, {
    enabled: tab === 'settlements',
  })
  const { data: expenses = [], isLoading: isExpensesLoading } = usePendingExpenses(undefined, undefined, {
    enabled: tab === 'expenses',
  })
  const { data: batches = [], isLoading: isBatchesLoading } = usePayoutBatches({ enabled: tab === 'batches' })

  // Mutations
  const updateSettingsMutation = useUpdatePayrollSettings()
  const settlePayoutsMutation = useSettlePayouts()
  const reviewExpenseMutation = useReviewExpense()
  const freezeOrderMutation = useFreezeOrderPayroll()
  const splitPayoutMutation = useSplitOrderPayout()

  return (
    <div className="space-y-6">
      {tab === 'expenses' ? (
        <ExpenseAuditDesk
          expenses={expenses}
          isLoading={isExpensesLoading}
          onReviewExpense={async (id, payload) => {
            try {
              await reviewExpenseMutation.mutateAsync({ id, payload })
              toast.success(
                payload.status === 'APPROVED'
                  ? 'Driver expense claim approved'
                  : 'Driver expense claim rejected'
              )
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Failed to review expense')
              throw err
            }
          }}
          isReviewing={reviewExpenseMutation.isPending}
        />
      ) : tab === 'settings' ? (
        <PayrollSettingsForm
          config={settings}
          isLoading={isSettingsLoading}
          onSave={async (payload) => {
            try {
              await updateSettingsMutation.mutateAsync(payload)
              toast.success('Payroll configuration updated successfully')
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Failed to update payroll configuration')
              throw err
            }
          }}
          isSaving={updateSettingsMutation.isPending}
        />
      ) : tab === 'split-allocations' ? (
        <MultiDriverSplitDesk
          onFreezeOrder={async (orderId, notes) => {
            toast.success('Order driver share frozen for split adjustment')
            const res = await freezeOrderMutation.mutateAsync({ orderId, notes })
            return { frozenDriverShare: res.frozenDriverShare }
          }}
          onSplitPayout={async (payload) => {
            try {
              await splitPayoutMutation.mutateAsync(payload)
              toast.success('Multi-driver split allocation settled')
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Failed to settle split payout')
              throw err
            }
          }}
          isSubmitting={freezeOrderMutation.isPending || splitPayoutMutation.isPending}
        />
      ) : tab === 'batches' ? (
        <PayoutBatchesTable batches={batches} isLoading={isBatchesLoading} />
      ) : tab === 'settlements' ? (
        <DriverSettlementDesk
          settlements={settlements}
          isLoading={isSettlementsLoading}
          onSettleBatch={async (payload) => {
            try {
              await settlePayoutsMutation.mutateAsync(payload)
              toast.success('Disbursement batch settled successfully')
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Failed to settle disbursement batch')
              throw err
            }
          }}
          isSettling={settlePayoutsMutation.isPending}
        />
      ) : (
        /* Default view for /payroll is the Monthly Driver Payouts Desk using the official APIs */
        <MonthlyDriverPayoutsDesk />
      )}
    </div>
  )
}
