import React from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { ShieldCheck, FileText, ExternalLink, CreditCard } from 'lucide-react'
import type { DriverDocumentItem } from '../Types'

export interface DocumentViewerModalProps {
  documentItem: DriverDocumentItem | null
  driverName?: string
  bankDetails?: {
    accountNumber?: string | null
    accountHolderName?: string | null
    ifscCode?: string | null
    bankName?: string | null
  } | null
  isOpen: boolean
  onClose: () => void
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  documentItem,
  driverName,
  bankDetails,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !documentItem) return null

  const isPassbook =
    documentItem.documentType === 'PASSBOOK' ||
    documentItem.documentType.toUpperCase().includes('PASSBOOK')

  const docTitle = isPassbook
    ? `Bank Passbook (${documentItem.side || 'SINGLE'})`
    : `${documentItem.documentType.replace(/_/g, ' ')} (${documentItem.side})`

  const isImage =
    documentItem.contentType?.startsWith('image/') ||
    documentItem.viewUrl?.includes('unsplash') ||
    documentItem.originalFileName?.match(/\.(jpg|jpeg|png|webp|avif)$/i)

  const renderDocStatusBadge = (status?: string | null) => {
    const norm = (status || '').toUpperCase()
    if (norm === 'APPROVED' || norm === 'VERIFIED') {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          Verified
        </span>
      )
    }
    if (norm === 'REJECTED') {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          Rejected
        </span>
      )
    }
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
        Pending Review
      </span>
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={docTitle}
      description={driverName ? `Verified document for driver ${driverName}` : 'KYC Compliance Document'}
      className="max-w-3xl p-3.5 sm:p-6"
    >
      <div className="space-y-3 sm:space-y-4">
        {/* Document Details Header Bar */}
        <div className="p-3 sm:p-3.5 bg-gray-50 border border-border rounded-xl text-xs">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-text">
                Document Status:
              </span>
              {renderDocStatusBadge(documentItem.status)}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-muted text-[10px] sm:text-[11px]">
              {documentItem.sizeBytes && (
                <span>Size: {(documentItem.sizeBytes / 1024).toFixed(0)} KB</span>
              )}
              {documentItem.reviewedAt && (
                <span>Verified: {new Date(documentItem.reviewedAt).toLocaleDateString('en-IN')}</span>
              )}
            </div>
          </div>
        </div>

        {/* For Passbook/Bank Document: Display Bank Details Above Image */}
        {isPassbook && bankDetails && (
          <div className="p-3.5 bg-purple-50/60 border border-purple-200/70 rounded-xl space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-primary font-bold text-xs uppercase tracking-wider">
              <CreditCard className="w-3.5 h-3.5" />
              <span>Direct Settlement Account Details</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <span className="text-text-muted text-[11px] block font-medium">Account Number:</span>
                <span className="font-mono font-bold text-text mt-0.5 block">
                  {bankDetails.accountNumber || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-text-muted text-[11px] block font-medium">Account Holder:</span>
                <span className="font-medium text-text mt-0.5 block truncate">
                  {bankDetails.accountHolderName || driverName || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-text-muted text-[11px] block font-medium">IFSC Code:</span>
                <span className="font-mono font-medium text-text mt-0.5 block">
                  {bankDetails.ifscCode || 'Not provided'}
                </span>
              </div>
              {bankDetails.bankName && (
                <div>
                  <span className="text-text-muted text-[11px] block font-medium">Bank Name:</span>
                  <span className="font-medium text-text mt-0.5 block">
                    {bankDetails.bankName}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Document Preview Display */}
        <div className="p-2 sm:p-4 bg-gray-100/60 border border-border rounded-xl sm:rounded-2xl flex flex-col items-center justify-center min-h-[180px] sm:min-h-[280px] max-h-[42vh] sm:max-h-[55vh] overflow-auto">
          {documentItem.viewUrl ? (
            isImage ? (
              <img
                src={documentItem.viewUrl}
                alt={docTitle}
                className="max-h-[38vh] sm:max-h-[50vh] max-w-full rounded-lg sm:rounded-xl object-contain shadow-xs border border-border bg-white"
              />
            ) : (
              <div className="text-center p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4 bg-white rounded-xl sm:rounded-2xl border border-border shadow-xs max-w-md w-full">
                <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-purple-50 border border-purple-200 text-primary flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5 sm:w-7 sm:h-7" />
                </div>
                <div>
                  <h4
                    className="font-bold text-text text-xs sm:text-sm truncate px-1"
                    title={docTitle}
                  >
                    {docTitle}
                  </h4>
                  <p className="text-[11px] sm:text-xs text-text-muted mt-0.5 sm:mt-1">
                    Portable Document Format (PDF) • Ready for inspection
                  </p>
                </div>
                <div className="pt-1 sm:pt-2">
                  <a
                    href={documentItem.viewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2 sm:py-2.5 px-3 sm:px-4 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-dark transition-all shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    Open PDF in Full Screen Viewer
                  </a>
                </div>
              </div>
            )
          ) : (
            <div className="text-center p-6 sm:p-8 text-text-muted space-y-2 max-w-sm mx-auto">
              <FileText className="w-8 h-8 sm:w-10 sm:h-10 mx-auto text-gray-400" />
              <p className="text-xs sm:text-sm font-semibold text-text">Document preview is not currently available.</p>
              <p className="text-[11px] sm:text-xs text-text-muted leading-relaxed">
                The file has not been uploaded yet or is currently being processed.
              </p>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-border">
          <p className="text-[10px] sm:text-[11px] text-text-muted truncate">
            HireD Operations & KYC Compliance Registry
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="px-4"
          >
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
