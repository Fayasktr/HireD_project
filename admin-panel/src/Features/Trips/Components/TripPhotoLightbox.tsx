import React from 'react'
import { ExternalLink, X } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'

export interface LightboxPhoto {
  title: string
  url: string | null
  fallbackKey?: string | null
}

interface TripPhotoLightboxProps {
  photo: LightboxPhoto | null
  onClose: () => void
}

export const TripPhotoLightbox: React.FC<TripPhotoLightboxProps> = ({ photo, onClose }) => {
  if (!photo) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl max-w-xl w-full p-4 z-10 space-y-3 shadow-2xl border border-border">
        <div className="flex items-center justify-between border-b border-border pb-2 gap-3">
          <span className="text-xs font-bold text-text truncate">{photo.title}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {photo.url && (
              <a
                href={photo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-muted hover:text-primary p-1 rounded-lg transition-colors"
                title="Open in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo preview"
              className="text-text-muted hover:text-text cursor-pointer p-1 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="rounded-xl overflow-hidden bg-black/10 flex items-center justify-center min-h-[240px]">
          {photo.url ? (
            <img
              src={photo.url}
              alt={photo.title}
              className="max-h-[420px] w-auto object-contain"
              onError={(e) => {
                ;(e.target as HTMLElement).style.display = 'none'
                const parent = (e.target as HTMLElement).parentElement
                if (parent && !parent.querySelector('.photo-fallback')) {
                  const fallback = document.createElement('div')
                  fallback.className = 'photo-fallback p-6 text-center text-xs text-text-muted font-mono break-all'
                  fallback.innerText = `Photo Key: ${photo.fallbackKey || photo.url}`
                  parent.appendChild(fallback)
                }
              }}
            />
          ) : (
            <div className="p-6 text-center text-xs text-text-muted font-mono break-all">
              Photo Key: {photo.fallbackKey || 'Unavailable'}
            </div>
          )}
        </div>
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}
