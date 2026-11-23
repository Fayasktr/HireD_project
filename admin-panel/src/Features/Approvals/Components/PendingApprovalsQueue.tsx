import { useState } from 'react'
import { ShieldCheck, Clock, CheckCircle2, ArrowRight, X } from 'lucide-react'
import { ApprovalBadge } from './ApprovalBadge'
import { TwoPersonSignOffModal } from './TwoPersonSignOffModal'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { toast } from '@/Store/UseToastStore'
import type { ApprovalItem } from '../Types'

// Initial seeded queue items representing real Phase 2 maker-checker workflows
const INITIAL_APPROVAL_ITEMS: ApprovalItem[] = [
  {
    id: 'appr-stmt-101',
    entityType: 'STATEMENT',
    entityReference: 'STM-2026-OCT-0042',
    title: 'Monthly B2B Statement Sign-Off',
    description: 'October consolidated billing statement for Acme Logistics Corp (34 trips)',
    status: 'PENDING_CHECKER',
    region: 'NCR',
    makerId: 'user-accounts-1',
    makerName: 'Sanjay Sharma',
    makerRole: 'ACCOUNTS',
    makerNote: 'All tolls and fuel receipts verified against GPS distance logs.',
    makerSignedAt: new Date(Date.now() - 3600000).toISOString(),
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    slaDeadline: new Date(Date.now() + 3600000).toISOString(),
    financialAmount: 48500,
  },
  {
    id: 'appr-trip-202',
    entityType: 'BACKDATED_TRIP',
    entityReference: 'TRP-BKD-8819',
    title: 'Back-Dated Trip Manual Entry',
    description: 'VIP Emergency driver dispatch recorded manually due to driver app battery failure',
    status: 'PENDING_CHECKER',
    region: 'Mumbai',
    makerId: 'user-ops-2',
    makerName: 'Priya Patel',
    makerRole: 'ADMIN',
    makerNote: 'Verified with physical trip sheet signed by transport coordinator.',
    makerSignedAt: new Date(Date.now() - 1800000).toISOString(),
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    slaDeadline: new Date(Date.now() + 7200000).toISOString(),
    financialAmount: 3200,
  },
  {
    id: 'appr-crd-303',
    entityType: 'CREDIT_LIMIT_OVERRIDE',
    entityReference: 'CO-REVOLV-019',
    title: 'B2B Revolving Credit Increase',
    description: 'Temporary credit increase from ₹1,00,000 to ₹1,50,000 for peak Diwali rush',
    status: 'PENDING_CHECKER',
    region: 'Bengaluru',
    makerId: 'user-acc-3',
    makerName: 'Kavita Nair',
    makerRole: 'ACCOUNTS',
    makerNote: 'Client has zero overdue invoices in the past 6 billing cycles.',
    makerSignedAt: new Date(Date.now() - 900000).toISOString(),
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    slaDeadline: new Date(Date.now() + 9000000).toISOString(),
    financialAmount: 50000,
  },
]

export interface PendingApprovalsQueueProps {
  isOpen: boolean
  onClose: () => void
}

export function PendingApprovalsQueue({ isOpen, onClose }: PendingApprovalsQueueProps) {
  const [items, setItems] = useState<ApprovalItem[]>(INITIAL_APPROVAL_ITEMS)
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null)
  const { activeRegions } = useActiveRegions()
  const { can, isSuperAdmin } = usePermission()

  if (!isOpen) return null

  // Filter items by region and permissions (PRD FR-103 & FR-201)
  const visibleItems = items.filter((item) => {
    if (!isSuperAdmin && item.region && !activeRegions.includes(item.region)) {
      return false
    }
    return can('approvals:act') || can('approvals:view')
  })

  const handleSignOff = async (action: 'APPROVE' | 'REJECT', notes?: string) => {
    if (!selectedItem) return

    setItems((prev) =>
      prev.map((it) =>
        it.id === selectedItem.id
          ? {
              ...it,
              status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
              checkerNote: notes,
              checkerSignedAt: new Date().toISOString(),
            }
          : it
      )
    )

    toast.success(
      action === 'APPROVE'
        ? `Item ${selectedItem.entityReference} verified and approved.`
        : `Item ${selectedItem.entityReference} rejected.`
    )
    setSelectedItem(null)
  }

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex justify-end animate-in fade-in duration-150">
        <div className="w-full max-w-md bg-surface h-full shadow-2xl flex flex-col border-l border-border animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-surface-muted/30">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <div>
                <h2 className="text-sm font-bold text-text">Pending Approvals Queue</h2>
                <p className="text-[11px] text-text-muted">Two-person dual-control review desk</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {visibleItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-text-muted">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-text">Queue is all clear!</p>
                <p className="mt-1">No pending maker-checker items in your selected regions.</p>
              </div>
            ) : (
              visibleItems.map((item) => {
                const isPending = item.status === 'PENDING_CHECKER'
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-border bg-surface hover:border-primary/40 hover:shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-primary block">
                          {item.entityReference}
                        </span>
                        <h3 className="text-xs font-bold text-text mt-0.5">{item.title}</h3>
                      </div>
                      <ApprovalBadge status={item.status} />
                    </div>

                    <p className="text-[11px] text-text-muted line-clamp-2">{item.description}</p>

                    <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5 text-text-muted">
                        <Clock className="w-3.5 h-3.5" />
                        <span>By {item.makerName}</span>
                        {item.region && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-muted text-[10px] font-semibold border border-border">
                            {item.region}
                          </span>
                        )}
                      </div>

                      {isPending && (
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Sign-off Modal */}
      <TwoPersonSignOffModal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        onSignOff={handleSignOff}
      />
    </>
  )
}
