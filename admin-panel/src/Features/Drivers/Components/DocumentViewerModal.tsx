import React, { useEffect, useRef, useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import {
  ShieldCheck,
  FileText,
  ExternalLink,
  CreditCard,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react'
import type { DriverDocumentItem } from '../Types'

export interface DocumentViewerModalProps {
  documentItem: DriverDocumentItem | null
  driverName?: string
  driverId?: string
  bankDetails?: {
    accountNumber?: string | null
    accountHolderName?: string | null
    ifscCode?: string | null
    bankName?: string | null
  } | null
  isOpen: boolean
  onClose: () => void
  onApprove?: (doc: DriverDocumentItem) => void
  onReject?: (doc: DriverDocumentItem, reason: string) => void
  isSubmitting?: boolean
}

const QUICK_REJECTION_REASONS = [
  'Blurry or unreadable photo',
  'Document expired or invalid validity',
  'Name does not match registration details',
  'Incomplete document or cropped edges',
  'Police clearance certificate older than 6 months',
]

const MIN_ZOOM = 0.5
const MAX_ZOOM = 2.5
const ZOOM_STEP = 0.25

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(z.toFixed(2))))

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  documentItem,
  driverName,
  bankDetails,
  isOpen,
  onClose,
  onApprove,
  onReject,
  isSubmitting = false,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1)
  const [rotation, setRotation] = useState<number>(0)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [isRejecting, setIsRejecting] = useState<boolean>(false)
  const [rejectionReason, setRejectionReason] = useState<string>('')

  const docViewKey = `${isOpen}:${documentItem?.id ?? ''}`
  const [prevDocViewKey, setPrevDocViewKey] = useState(docViewKey)
  if (docViewKey !== prevDocViewKey) {
    setPrevDocViewKey(docViewKey)
    setZoomLevel(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
    setIsDragging(false)
    setIsRejecting(false)
    setRejectionReason('')
  }

  const canvasRef = useRef<HTMLDivElement | null>(null)
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null)
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null)

  useEffect(() => {
    const el = canvasRef.current
    if (!el || !isOpen) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) {
        // Trackpad pinch-to-zoom or Ctrl+wheel
        const delta = -e.deltaY * 0.01
        setZoomLevel((z) => clampZoom(z + delta))
      } else {
        // Two-finger trackpad pan
        setPan((p) => ({
          x: p.x - e.deltaX,
          y: p.y - e.deltaY,
        }))
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [isOpen, documentItem?.id])

  if (!isOpen || !documentItem) return null

  const isProfilePhoto = documentItem.id === 'profile-photo'

  const isPassbook =
    !isProfilePhoto &&
    (documentItem.documentType === 'PASSBOOK' ||
      documentItem.documentType.toUpperCase().includes('PASSBOOK'))

  const docTitle = isProfilePhoto
    ? 'Profile Photo'
    : isPassbook
      ? `Bank Passbook (${documentItem.side || 'SINGLE'})`
      : `${documentItem.documentType.replace(/_/g, ' ')} (${documentItem.side})`

  const isImage =
    documentItem.contentType?.startsWith('image/') ||
    documentItem.viewUrl?.includes('unsplash') ||
    documentItem.originalFileName?.match(/\.(jpg|jpeg|png|webp|avif)$/i)

  const handleZoomIn = () => setZoomLevel((z) => clampZoom(z + ZOOM_STEP))
  const handleZoomOut = () => setZoomLevel((z) => clampZoom(z - ZOOM_STEP))
  const handleRotate = () => setRotation((r) => (r + 90) % 360)
  const handleResetView = () => {
    setZoomLevel(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
  }

  const isMaxZoom = zoomLevel >= MAX_ZOOM
  const isMinZoom = zoomLevel <= MIN_ZOOM
  const isDefaultView = zoomLevel === 1 && rotation === 0 && pan.x === 0 && pan.y === 0

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.currentTarget.setPointerCapture(e.pointerId)
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      pinchStartRef.current = { distance: dist || 1, zoom: zoomLevel }
      dragOriginRef.current = null
      setIsDragging(true)
    } else if (activePointersRef.current.size === 1) {
      dragOriginRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }
      setIsDragging(true)
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      const ratio = dist / pinchStartRef.current.distance
      setZoomLevel(clampZoom(pinchStartRef.current.zoom * ratio))
    } else if (activePointersRef.current.size === 1 && dragOriginRef.current) {
      setPan({
        x: e.clientX - dragOriginRef.current.x,
        y: e.clientY - dragOriginRef.current.y,
      })
    }
  }

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null
    }
    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0]
      dragOriginRef.current = { x: remaining.x - pan.x, y: remaining.y - pan.y }
    } else if (activePointersRef.current.size === 0) {
      dragOriginRef.current = null
      setIsDragging(false)
    }
  }

  const handleConfirmReject = () => {
    if (rejectionReason.trim().length < 5) return
    onReject?.(documentItem, rejectionReason.trim())
    setIsRejecting(false)
    setRejectionReason('')
  }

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
          <XCircle className="w-3 h-3 text-rose-600" />
          Rejected
        </span>
      )
    }
    if (norm === 'RE_UPLOADED') {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <RotateCcw className="w-3 h-3 text-indigo-600" />
          Re-uploaded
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
      description={
        isProfilePhoto
          ? driverName
            ? `Profile picture for driver ${driverName}`
            : 'Driver Profile Photo'
          : driverName
            ? `Verified document for driver ${driverName}`
            : 'KYC Compliance Document'
      }
      className="max-w-3xl p-3.5 sm:p-6"
    >
      <div className="space-y-3 sm:space-y-4">
        {/* Document Details Header Bar */}
        {(!isProfilePhoto || documentItem.sizeBytes || documentItem.reviewedAt || documentItem.rejectionReason) && (
          <div className="p-3 sm:p-3.5 bg-gray-50 border border-border rounded-xl text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1 min-w-0">
              {!isProfilePhoto && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-text">Document Status:</span>
                  {renderDocStatusBadge(documentItem.status)}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-muted text-[10px] sm:text-[11px]">
                {documentItem.sizeBytes && (
                  <span>Size: {(documentItem.sizeBytes / 1024).toFixed(0)} KB</span>
                )}
                {documentItem.reviewedAt && (
                  <span>Verified: {new Date(documentItem.reviewedAt).toLocaleDateString('en-IN')}</span>
                )}
                {documentItem.rejectionReason && (
                  <span className={documentItem.status === 'RE_UPLOADED' ? 'text-indigo-700 font-medium' : 'text-rose-600 font-medium'}>
                    {documentItem.status === 'RE_UPLOADED' ? 'Previous Reason: ' : 'Reason: '}
                    {documentItem.rejectionReason}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* If document is Re-uploaded, show informative banner with previous rejection context */}
        {documentItem.status === 'RE_UPLOADED' && documentItem.rejectionReason && (
          <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-xl flex items-start gap-2.5 text-xs text-indigo-950">
            <RotateCcw className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-indigo-900">Document Re-uploaded by Driver</span>
              <p className="text-[11px] text-indigo-800 mt-0.5">
                Previous Rejection Reason: <span className="font-medium">{documentItem.rejectionReason}</span>
              </p>
              <p className="text-[10px] text-indigo-600 mt-0.5">
                Please verify that the replacement file addresses the issue above before approving.
              </p>
            </div>
          </div>
        )}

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
                  <span className="font-medium text-text mt-0.5 block">{bankDetails.bankName}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Document Preview Display Canvas */}
        <div className="p-2 sm:p-4 bg-gray-100/60 border border-border rounded-xl sm:rounded-2xl flex flex-col items-center justify-center min-h-[220px] sm:min-h-[300px] h-[42vh] sm:h-[52vh] overflow-hidden relative">
          {documentItem.viewUrl ? (
            isImage ? (
              <>
                <div
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUpOrCancel}
                  onPointerCancel={handlePointerUpOrCancel}
                  onDoubleClick={() => {
                    if (zoomLevel > 1) {
                      setZoomLevel(1)
                      setPan({ x: 0, y: 0 })
                    } else {
                      setZoomLevel(2)
                    }
                  }}
                  className={`w-full h-full flex items-center justify-center overflow-hidden touch-none select-none ${
                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                >
                  <img
                    src={documentItem.viewUrl}
                    alt={docTitle}
                    draggable={false}
                    style={{
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomLevel}) rotate(${rotation}deg)`,
                      transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                    }}
                    className="max-h-[36vh] sm:max-h-[46vh] max-w-full rounded-lg sm:rounded-xl object-contain shadow-xs border border-border bg-white pointer-events-none"
                  />
                </div>

                {/* Image Inspection Zoom, Rotate & Reset Controls (Bottom-Right) */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute bottom-3 right-3 z-10 flex items-center gap-1 bg-white/95 backdrop-blur-xs border border-border rounded-lg p-1 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    disabled={isMaxZoom}
                    className="p-1.5 text-text-muted hover:text-text hover:bg-slate-100 rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-text-muted"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    disabled={isMinZoom}
                    className="p-1.5 text-text-muted hover:text-text hover:bg-slate-100 rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-text-muted"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="p-1.5 text-text-muted hover:text-text hover:bg-slate-100 rounded cursor-pointer"
                    title="Rotate 90 degrees"
                    aria-label="Rotate 90 degrees"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    disabled={isDefaultView}
                    className="p-1.5 text-text-muted hover:text-text hover:bg-slate-100 rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-text-muted"
                    title="Reset Zoom, Pan & Rotation"
                    aria-label="Reset View"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4 bg-white rounded-xl sm:rounded-2xl border border-border shadow-xs max-w-md w-full">
                <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-purple-50 border border-purple-200 text-primary flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5 sm:w-7 sm:h-7" />
                </div>
                <div>
                  <h4 className="font-bold text-text text-xs sm:text-sm truncate px-1" title={docTitle}>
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

        {/* Inline Rejection Reason Panel */}
        {isRejecting && (
          <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-xl space-y-2.5 animate-in fade-in duration-150">
            <div className="flex items-center gap-1.5 text-rose-800 font-bold text-xs">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Specify Document Rejection Reason (Mandatory)</span>
            </div>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this document was rejected so the driver can upload a valid replacement..."
              rows={2}
              className="w-full text-xs p-2.5 bg-white border border-rose-300 rounded-lg text-text focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
            {/* Quick Reason Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] text-rose-700 font-medium">Quick reasons:</span>
              {QUICK_REJECTION_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setRejectionReason(reason)}
                  className="text-[10px] px-2 py-0.5 bg-white hover:bg-rose-100 border border-rose-200 text-rose-800 rounded-md transition-colors cursor-pointer"
                >
                  {reason}
                </button>
              ))}
            </div>
            {/* Action buttons */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsRejecting(false)
                  setRejectionReason('')
                }}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={rejectionReason.trim().length < 5 || isSubmitting}
                onClick={handleConfirmReject}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-3"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-border flex-wrap gap-2">
          {/* Inspection Verification Actions */}
          {(onApprove || onReject) && !isRejecting ? (
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={isSubmitting || documentItem.status === 'APPROVED'}
                onClick={() => onApprove?.(documentItem)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verify Document</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => setIsRejecting(true)}
                className="border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </Button>
            </div>
          ) : (
            <p className="text-[10px] sm:text-[11px] text-text-muted truncate">
              HireD Operations & KYC Compliance Registry
            </p>
          )}

          <Button variant="secondary" size="sm" onClick={onClose} className="px-4">
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
