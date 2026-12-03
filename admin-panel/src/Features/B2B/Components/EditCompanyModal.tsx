import React, { useState } from 'react'
import { IndianRupee } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { RegionMultiSelect } from '@/Features/B2B/Components/RegionMultiSelect'
import { ClientPriceChartModal } from '@/Features/B2B/Components/ClientPriceChartModal'
import { useUpdateCompany, useClientPriceChart } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Company } from '@/Features/B2B/Types'

interface EditCompanyModalProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface EditCompanyFormProps {
  company: Company
  onClose: () => void
  onSuccess?: () => void
}

function EditCompanyForm({ company, onClose, onSuccess }: EditCompanyFormProps) {
  const [notes, setNotes] = useState(company.notes || '')
  const [regionIds, setRegionIds] = useState<string[]>(
    company.regionIds || company.regions?.map((r) => r.id) || []
  )
  const [isPriceChartModalOpen, setIsPriceChartModalOpen] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)

  const { role } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const canViewRateChart = canViewPrices || role === 'HR'

  const updateCompanyMutation = useUpdateCompany(company.id)
  const { data: priceChart, isLoading: isLoadingPriceChart } = useClientPriceChart(company.id, {
    enabled: canViewRateChart,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    try {
      await updateCompanyMutation.mutateAsync({
        notes: notes.trim() || undefined,
        regionIds,
      })
      toast.edit(`Corporate account "${company.name}" updated successfully`)
      onClose()
      onSuccess?.()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to update corporate profile.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {apiError && (
        <Alert variant="error" className="mb-4">
          {apiError}
        </Alert>
      )}

      {/* Company Rate Chart Configuration */}
      {canViewRateChart && (
        <div className="p-4 bg-purple-50/60 border border-purple-100 rounded-2xl flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-[#6F2794]" />
                <span>Client Rate Chart</span>
              </h4>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  priceChart?.isDefault
                    ? 'bg-slate-100 text-slate-700 border-slate-200'
                    : 'bg-[#F3E8FA] text-[#6F2794] border-purple-200'
                }`}
              >
                {priceChart?.isDefault ? 'Global Default' : 'Custom Override'}
              </span>
            </div>
            <p className="text-[11px] text-purple-700/80 mt-1">
              {isLoadingPriceChart
                ? 'Loading active rate chart...'
                : priceChart?.isDefault
                ? 'Using standard global distance bands. Configure a custom rate chart for this company.'
                : `${priceChart?.bands?.length || 0} custom distance band(s) configured overriding the platform rate.`}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsPriceChartModalOpen(true)}
            className="text-xs shrink-0 cursor-pointer"
          >
            Configure Rate Chart
          </Button>
        </div>
      )}

      {/* Operating Regions */}
      <div className="p-4 bg-slate-50/60 border border-gray-200/80 rounded-2xl space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-gray-700">Operating Regions</label>
        <RegionMultiSelect
          selectedIds={regionIds}
          onChange={setRegionIds}
        />
      </div>

      {/* Operational Notes */}
      <Textarea
        label="Operational Notes (Optional)"
        placeholder="Key account directives, billing cycles, or dedicated requirements"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
      />

      {/* Modal Actions */}
      <div className="flex items-center justify-end gap-3 pt-5 border-t border-gray-100">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={updateCompanyMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateCompanyMutation.isPending}
        >
          Save Changes
        </Button>
      </div>

      {/* Child Client Price Chart Modal for this Company */}
      <ClientPriceChartModal
        isOpen={isPriceChartModalOpen}
        onClose={() => setIsPriceChartModalOpen(false)}
        company={company}
      />
    </form>
  )
}

export const EditCompanyModal: React.FC<EditCompanyModalProps> = ({
  company,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen || !company) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Corporate Partner Profile"
      description={`Update operational configuration and regions for ${company.name}.`}
      className="max-w-2xl"
    >
      <EditCompanyForm
        company={company}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  )
}
