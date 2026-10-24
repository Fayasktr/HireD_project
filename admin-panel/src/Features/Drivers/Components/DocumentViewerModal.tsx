import React from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { ExternalLink, ShieldCheck, FileText, Download } from 'lucide-react'
import type { DriverDocumentItem } from '../Types'

interface DocumentViewerModalProps {
  documentItem: DriverDocumentItem | null
  driverName?: string
  isOpen: boolean
  onClose: () => void
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  documentItem,
  driverName,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !documentItem) return null

  const docTitle = `${documentItem.documentType.replace(/_/g, ' ')} (${documentItem.side})`
  const isImage =
    documentItem.contentType?.startsWith('image/') ||
    documentItem.viewUrl?.includes('unsplash') ||
    documentItem.originalFileName?.match(/\.(jpg|jpeg|png|webp|avif)$/i)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={docTitle}
      description={driverName ? `Verified document for driver ${driverName}` : 'KYC Compliance Document'}
      className="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Document Details Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gray-50 border border-border rounded-xl text-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-text">{documentItem.originalFileName || 'document_file.pdf'}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Verified
              </span>
            </div>
            <div className="flex items-center gap-3 text-text-muted text-[11px]">
              {documentItem.sizeBytes && (
                <span>Size: {(documentItem.sizeBytes / 1024).toFixed(0)} KB</span>
              )}
              {documentItem.reviewedAt && (
                <span>Verified: {new Date(documentItem.reviewedAt).toLocaleDateString('en-IN')}</span>
              )}
            </div>
          </div>

          {documentItem.viewUrl && (
            <a
              href={documentItem.viewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary hover:text-primary-dark bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Original
            </a>
          )}
        </div>

        {/* Document Preview Display */}
        <div className="p-4 bg-gray-100/60 border border-border rounded-2xl flex flex-col items-center justify-center min-h-[320px] max-h-[60vh] overflow-auto">
          {documentItem.viewUrl ? (
            isImage ? (
              <img
                src={documentItem.viewUrl}
                alt={docTitle}
                className="max-h-[55vh] max-w-full rounded-xl object-contain shadow-xs border border-border bg-white"
              />
            ) : (
              <div className="text-center p-8 space-y-4 bg-white rounded-2xl border border-border shadow-xs max-w-md w-full">
                <div className="w-14 h-14 rounded-2xl bg-purple-50 border border-purple-200 text-primary flex items-center justify-center mx-auto">
                  <FileText className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="font-bold text-text text-sm">{documentItem.originalFileName || docTitle}</h4>
                  <p className="text-xs text-text-muted mt-1">
                    Portable Document Format (PDF) • Ready for inspection
                  </p>
                </div>
                <div className="pt-2">
                  <a
                    href={documentItem.viewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-dark transition-all shadow-xs"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open PDF in Full Screen Viewer
                  </a>
                </div>
              </div>
            )
          ) : (
            <div className="text-center p-8 text-text-muted space-y-2">
              <FileText className="w-10 h-10 mx-auto text-gray-400" />
              <p className="text-xs font-medium">Document URL is not currently available.</p>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <p className="text-[11px] text-text-muted">
            HireD Operations & KYC Compliance Registry
          </p>
          <div className="flex items-center gap-2">
            {documentItem.viewUrl && (
              <a
                href={documentItem.viewUrl}
                download={documentItem.originalFileName || 'driver_document'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-text border border-border rounded-xl hover:bg-page transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
