import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import {
  usePayrollMetrics,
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
import { PayrollMetricsCards } from '../Components/PayrollMetricsCards'
import { PayrollTabs, type PayrollTabType } from '../Components/PayrollTabs'
import { DriverSettlementDesk } from '../Components/DriverSettlementDesk'
import { ExpenseAuditDesk } from '../Components/ExpenseAuditDesk'
import { PayrollSettingsForm } from '../Components/PayrollSettingsForm'
import { MultiDriverSplitDesk } from '../Components/MultiDriverSplitDesk'
import { PayoutBatchesTable } from '../Components/PayoutBatchesTable'

export function PayrollPage() {
  const [activeTab, setActiveTab] = useState<PayrollTabType>('settlements')

  // Queries
  const { data: metrics, isLoading: isMetricsLoading, refetch: refetchMetrics } = usePayrollMetrics()
  const { data: settings, isLoading: isSettingsLoading } = usePayrollSettings()
  const { data: settlements = [], isLoading: isSettlementsLoading } = usePendingSettlements()
  const { data: expenses = [], isLoading: isExpensesLoading } = usePendingExpenses()
  const { data: batches = [], isLoading: isBatchesLoading } = usePayoutBatches()

  // Mutations
  const updateSettingsMutation = useUpdatePayrollSettings()
  const settlePayoutsMutation = useSettlePayouts()
  const reviewExpenseMutation = useReviewExpense()
  const freezeOrderMutation = useFreezeOrderPayroll()
  const splitPayoutMutation = useSplitOrderPayout()

  const handleRefreshAll = () => {
    refetchMetrics()
  }

  const pendingSettlementsCount = settlements.filter((s) => s.status === 'PENDING').length
  const pendingExpensesCount = expenses.filter((e) => e.status === 'PENDING').length

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex items-center justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={handleRefreshAll}
          className="flex items-center gap-1.5 self-start sm:self-auto text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Desk</span>
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <PayrollMetricsCards metrics={metrics} isLoading={isMetricsLoading} />

      {/* Navigation Tabs */}
      <PayrollTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        pendingSettlementsCount={pendingSettlementsCount}
        pendingExpensesCount={pendingExpensesCount}
      />

      {/* Sub-Desks */}
      <div>
        {activeTab === 'settlements' && (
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
        )}

        {activeTab === 'expenses' && (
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
        )}

        {activeTab === 'settings' && (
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
        )}

        {activeTab === 'split-allocations' && (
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
        )}

        {activeTab === 'batches' && (
          <PayoutBatchesTable batches={batches} isLoading={isBatchesLoading} />
        )}
      </div>
    </div>
  )
}
