import React, { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ListChecks, Plus, Trash2, Edit2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { httpClient } from '@/Lib/Http/Client'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { WORK_TYPE_ENDPOINTS } from '../Api/Endpoints'

export interface WorkTypeChecklistItem {
  id: string
  label: string
  required: boolean
}

export interface WorkTypeTemplate {
  id: string
  name: string
  description: string | null
  checklistItems: WorkTypeChecklistItem[]
  otpRequired: boolean
  yardRuleRequired: boolean
  isActive: boolean
}

interface WorkTypeTemplatesModalProps {
  isOpen: boolean
  onClose: () => void
}

export const WorkTypeTemplatesModal: React.FC<WorkTypeTemplatesModalProps> = ({ isOpen, onClose }) => {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [otpRequired, setOtpRequired] = useState(false)
  const [yardRuleRequired, setYardRuleRequired] = useState(false)
  const [checklistItems, setChecklistItems] = useState<WorkTypeChecklistItem[]>([])

  const { data: templates = [], isLoading } = useQuery<WorkTypeTemplate[]>({
    queryKey: ['staff-work-type-templates'],
    enabled: isOpen,
    queryFn: async () => {
      const res = await httpClient.get<{ data?: { templates?: WorkTypeTemplate[] } }>(WORK_TYPE_ENDPOINTS.TEMPLATES)
      return res.data?.data?.templates ?? []
    },
  })

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setDescription('')
    setOtpRequired(false)
    setYardRuleRequired(false)
    setChecklistItems([])
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleanedItems = checklistItems
        .map((item, idx) => ({
          id: item.id || `chk-${idx + 1}`,
          label: item.label.trim(),
          required: item.required,
        }))
        .filter((item) => item.label.length > 0)

      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        checklistItems: cleanedItems,
        otpRequired,
        yardRuleRequired,
      }

      if (editingId) {
        await httpClient.put(WORK_TYPE_ENDPOINTS.TEMPLATE(editingId), payload)
      } else {
        await httpClient.post(WORK_TYPE_ENDPOINTS.TEMPLATES, payload)
      }
    },
    onSuccess: () => {
      toast.success(editingId ? 'Work type template updated.' : 'Work type template created.')
      queryClient.invalidateQueries({ queryKey: ['staff-work-type-templates'] })
      resetForm()
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: async (tpl: WorkTypeTemplate) => {
      await httpClient.patch(WORK_TYPE_ENDPOINTS.TEMPLATE_STATUS(tpl.id), { isActive: !tpl.isActive })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-work-type-templates'] })
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const startEdit = (tpl: WorkTypeTemplate) => {
    setEditingId(tpl.id)
    setName(tpl.name)
    setDescription(tpl.description || '')
    setOtpRequired(tpl.otpRequired)
    setYardRuleRequired(tpl.yardRuleRequired)
    setChecklistItems(tpl.checklistItems.length > 0 ? tpl.checklistItems : [])
  }

  const addChecklistItem = () => {
    setChecklistItems((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${prev.length + 1}`, label: '', required: true },
    ])
  }

  const updateChecklistItem = (id: string, patch: Partial<WorkTypeChecklistItem>) => {
    setChecklistItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const removeChecklistItem = (id: string) => {
    setChecklistItems((prev) => prev.filter((item) => item.id !== id))
  }

  if (!isOpen) return null

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Other Works Checklist Templates">
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim().length < 2) {
              toast.error('Work type name must be at least 2 characters.')
              return
            }
            saveMutation.mutate()
          }}
          className="space-y-3 p-4 rounded-xl border border-border bg-surface-muted/40"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Work Type Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Workshop Service"
                maxLength={100}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Description</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                maxLength={500}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={otpRequired}
                onChange={(e) => setOtpRequired(e.target.checked)}
                className="accent-primary"
              />
              <span>Require Closure OTP</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={yardRuleRequired}
                onChange={(e) => setYardRuleRequired(e.target.checked)}
                className="accent-primary"
              />
              <span>30-Min Early Arrival Rule</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-secondary">Checklist Items ({checklistItems.length})</span>
              <Button type="button" variant="outline" size="sm" onClick={addChecklistItem}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Item
              </Button>
            </div>
            {checklistItems.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2">
                <Input
                  value={item.label}
                  onChange={(e) => updateChecklistItem(item.id, { label: e.target.value })}
                  placeholder={`Checklist item #${idx + 1}`}
                  maxLength={150}
                />
                <button
                  type="button"
                  onClick={() => updateChecklistItem(item.id, { required: !item.required })}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium shrink-0 cursor-pointer"
                >
                  {item.required ? 'Required' : 'Optional'}
                </button>
                <button
                  type="button"
                  onClick={() => removeChecklistItem(item.id)}
                  className="p-1.5 text-text-muted hover:text-danger cursor-pointer"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {editingId && (
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
            <Button type="submit" size="sm" isLoading={saveMutation.isPending}>
              {editingId ? 'Update Template' : 'Create Template'}
            </Button>
          </div>
        </form>

        <div className="space-y-2 max-h-72 overflow-y-auto">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
            <ListChecks className="w-4 h-4 text-primary" />
            <span>Configured Work Types ({templates.length})</span>
          </div>
          {isLoading ? (
            <p className="text-xs text-text-muted">Loading templates...</p>
          ) : templates.length === 0 ? (
            <p className="text-xs text-text-muted">No work type templates configured yet.</p>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary">{tpl.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface-muted text-text-secondary">
                      {tpl.checklistItems.length} items
                    </span>
                    {!tpl.isActive && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">Inactive</span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    OTP: {tpl.otpRequired ? 'Required' : 'Optional'} · Yard Rule: {tpl.yardRuleRequired ? 'Yes' : 'No'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" variant="outline" size="sm" onClick={() => startEdit(tpl)}>
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleStatusMutation.mutate(tpl)}
                  >
                    {tpl.isActive ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  )
}
