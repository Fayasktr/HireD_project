import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Input, Modal, Select, Textarea } from '@/Components/Ui'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { statementApi } from '../Api/StatementApi'
import { statementKeys } from '../Hooks/UseStatementQueries'
import type { Statement, StatementAdjustmentInput } from '../Types'

export function StatementAdjustmentModal({ statement, onClose }: { statement: Statement; onClose: () => void }) {
  const outstanding = statement.outstandingBalance ?? (statement.invoiceTotal ?? statement.totalTripAmount) - (statement.amountPaid ?? 0)
  const refundable = Number(statement.amountPaid ?? 0) - Number(statement.refundTotal ?? 0)
  const [type, setType] = useState<StatementAdjustmentInput['type']>(outstanding > 0 ? 'CREDIT_NOTE' : 'REFUND')
  const queryClient = useQueryClient()
  const limit = type === 'CREDIT_NOTE' ? outstanding : refundable
  const mutation = useMutation({
    mutationFn: (input: StatementAdjustmentInput) => statementApi.adjustStatement(statement.id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: statementKeys.all })
      toast.success('Statement adjustment recorded')
      onClose()
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    mutation.mutate({
      type, amount: Number(data.get('amount')),
      reference: String(data.get('reference')).trim(), reason: String(data.get('reason')).trim(),
    })
  }

  return (
    <Modal isOpen onClose={onClose} title={`Adjust ${statement.statementNumber}`}>
      <form className="space-y-4" onSubmit={submit}>
        {mutation.error && <Alert variant="error">{getApiErrorMessage(mutation.error, 'Could not record adjustment.')}</Alert>}
        <Select<StatementAdjustmentInput['type']>
          label="Adjustment type"
          value={type}
          onChange={setType}
          options={[
            { value: 'CREDIT_NOTE', label: 'Credit note', disabled: outstanding <= 0 },
            { value: 'REFUND', label: 'Bank refund', disabled: refundable <= 0 },
          ]}
        />
        {type === 'REFUND' && <p className="text-sm text-text-muted">Record a bank refund after the transfer has been made.</p>}
        <Input name="amount" label="Amount (₹)" type="number" min="0.01" max={limit.toFixed(2)} step="0.01" required />
        <Input name="reference" label={type === 'REFUND' ? 'Bank refund reference' : 'Credit note number'} pattern="[A-Za-z0-9/\\-]{3,60}" required />
        <Textarea name="reason" label="Reason" minLength={3} maxLength={500} required />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mutation.isPending || limit <= 0}>Record adjustment</Button>
        </div>
      </form>
    </Modal>
  )
}
