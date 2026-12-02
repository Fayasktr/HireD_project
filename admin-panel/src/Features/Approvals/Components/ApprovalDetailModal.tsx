import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { ShieldCheck, Clock, User, Calendar, FileText, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { ApprovalBadge } from './ApprovalBadge'
import { useApprovalDetail } from '../Hooks/UseApprovalsQueries'
import { formatRoleLabel, mapApprovalRecordToItem, type ApprovalItem } from '../Types'
import { formatPayloadLabel, formatPayloadEntry } from '../Utils/FormatPayload'

export interface ApprovalDetailModalProps {
  isOpen: boolean
  onClose: () => void
  approvalId: string | null
  onOpenReview?: (item: ApprovalItem) => void
  canReview?: boolean
  isMaker?: boolean
}

export function ApprovalDetailModal({
  isOpen,
  onClose,
  approvalId,
  onOpenReview,
  canReview = false,
  isMaker = false,
}: ApprovalDetailModalProps) {
  const { isSuperAdmin } = usePermission()
  const { data: record, isLoading, isError, error } = useApprovalDetail(approvalId || '')

  if (!isOpen || !approvalId) return null

  const item = record ? mapApprovalRecordToItem(record) : null
  const payload = (record?.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Approval Request Audit Details"
      description="Review history and request details."
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-8 space-y-3 animate-pulse" data-testid="detail-loading-skeleton">
            <div className="h-4 w-3/4 bg-surface-muted rounded" />
            <div className="h-20 w-full bg-surface-muted rounded-xl" />
            <div className="h-12 w-full bg-surface-muted rounded-xl" />
          </div>
        ) : isError ? (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error instanceof Error ? error.message : 'Failed to load approval details.'}</span>
            </div>
          </Alert>
        ) : record && item ? (
          <>
            {record.confirmedAt && (
              <p className="text-xs text-text-muted">
                Admin confirmation recorded on {new Intl.DateTimeFormat('en-IN', {
                  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
                }).format(new Date(record.confirmedAt))}
              </p>
            )}
            {/* Header Status & Reference */}
            <div className="p-3.5 bg-surface-muted/60 border border-border rounded-xl space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-primary block">
                    {item.entityReference}
                  </span>
                  <h3 className="text-sm font-bold text-text mt-0.5">{item.title}</h3>
                </div>
                <ApprovalBadge status={item.status} />

              </div>
              <p className="text-xs text-text-muted">{item.description}</p>
            </div>

            {/* Rejection Alert if rejected */}
            {record.status === 'REJECTED' && record.rejectionReason && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Mandatory Audit Rejection Reason</span>
                </div>
                <p className="text-xs text-rose-800 leading-relaxed pl-5.5">
                  {record.rejectionReason}
                </p>
              </div>
            )}

            {/* Audit Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-surface border border-border rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-text-muted text-[11px] font-semibold">
                  <User className="w-3.5 h-3.5 text-primary" />
                  <span>Initiated By (Maker)</span>
                </div>
                <p className="font-semibold text-text">{item.makerName}</p>
                <p className="text-[10px] text-text-muted">
                  {formatRoleLabel(item.makerRole)}
                  {item.makerEmail && item.makerEmail !== item.makerName ? ` · ${item.makerEmail}` : ''}
                </p>
              </div>

              <div className="p-2.5 bg-surface border border-border rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-text-muted text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Audited By (Checker)</span>
                </div>
                <p className="font-semibold text-text">
                  {record.reviewedById ? item.checkerName || 'Reviewer' : 'Pending Audit'}
                </p>
                {record.reviewedById && (
                  <p className="text-[10px] text-text-muted">
                    {formatRoleLabel(item.checkerRole)}
                    {item.checkerEmail && item.checkerEmail !== item.checkerName ? ` · ${item.checkerEmail}` : ''}
                  </p>
                )}
              </div>

              <div className="p-2.5 bg-surface border border-border rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-text-muted text-[11px] font-semibold">
                  <Calendar className="w-3.5 h-3.5 text-text-muted" />
                  <span>Created Timestamp</span>
                </div>
                <p className="font-medium text-text text-[11px]">
                  {new Date(record.createdAt).toLocaleString('en-IN', { hour12: true })}
                </p>
              </div>

              <div className="p-2.5 bg-surface border border-border rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-text-muted text-[11px] font-semibold">
                  <Clock className="w-3.5 h-3.5 text-text-muted" />
                  <span>Decision Timestamp</span>
                </div>
                <p className="font-medium text-text text-[11px]">
                  {record.reviewedAt ? new Date(record.reviewedAt).toLocaleString('en-IN', { hour12: true }) : 'Awaiting Review'}
                </p>
              </div>
            </div>

            {/* Target Information */}
            <div className="p-3 bg-surface border border-border rounded-xl text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Target Entity:</span>
                <span className="font-semibold text-text">{item.targetTypeLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Target:</span>
                <span className="font-semibold text-text">{item.entityReference}</span>
              </div>
              {item.region && (
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">Region:</span>
                  <span className="font-semibold text-text">{item.region}</span>
                </div>
              )}
              {record.slaEscalatedAt && (
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">SLA Escalated:</span>
                  <span className="font-semibold text-amber-800">
                    {new Date(record.slaEscalatedAt).toLocaleString('en-IN', { hour12: true })}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Request Type:</span>
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider">
                  {record.requestType.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            {/* Submitted Payload Summary */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <FileText className="w-3.5 h-3.5" />
                <span>Submitted Payload Details</span>
              </div>
              <div className="bg-surface-muted/70 border border-border rounded-xl divide-y divide-border/60 text-xs max-h-44 overflow-y-auto">
                {Object.keys(payload).length === 0 ? (
                  <p className="p-3 text-text-muted italic">No additional parameters submitted.</p>
                ) : (
                  Object.entries(payload).map(([key, value]) => (
                    <div key={key} className="px-3 py-2 flex items-start justify-between gap-4">
                      <span className="text-text-muted font-medium shrink-0">
                        {formatPayloadLabel(key)}
                      </span>
                      <span className="font-semibold text-text text-right break-words">
                        {formatPayloadEntry(key, value)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {isSuperAdmin && record.status === 'PENDING' && record.reviewStage === 'LEAD_HEAD_SIGN_OFF' && (
              <Alert variant="info">
                Final sign-off requires an eligible Lead/Head in {record.regionName || 'the pickup region'}.
                Assign a reviewer in Staff Management if the region has none.
              </Alert>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>
              {record.status === 'PENDING' && onOpenReview && (
                <>
                  {isMaker ? (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      Awaiting 2nd Reviewer
                    </span>
                  ) : (record.allowedActions?.includes('APPROVE') ?? canReview) ? (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => {
                        onClose()
                        onOpenReview(item)
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      Review & Sign Off
                    </Button>
                  ) : (
                    <span className="text-xs text-text-muted italic">View only</span>
                  )}
                </>
              )}
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  )
}
