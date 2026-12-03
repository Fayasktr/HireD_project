import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { cn } from '@/Lib/Utils'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
  bodyClassName?: string
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  className,
  bodyClassName,
}: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const scrollBodyRef = useRef<HTMLDivElement>(null)
  const previousActiveElement = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)

  const updateScrollIndicators = useCallback(() => {
    const el = scrollBodyRef.current
    if (!el) {
      setCanScrollUp(false)
      setCanScrollDown(false)
      return
    }
    const hasOverflow = el.scrollHeight > el.clientHeight + 2
    setCanScrollUp(hasOverflow && el.scrollTop > 4)
    setCanScrollDown(hasOverflow && el.scrollTop + el.clientHeight < el.scrollHeight - 4)
  }, [])

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement
      // Focus first focusable element inside modal
      const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      if (focusable && focusable.length > 0) {
        focusable[0].focus()
      } else {
        modalRef.current?.focus()
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onCloseRef.current()
          return
        }

        // Trap focus
        if (e.key === 'Tab' && modalRef.current) {
          const focusables = modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
          if (focusables.length === 0) return

          const first = focusables[0]
          const last = focusables[focusables.length - 1]

          if (e.shiftKey) {
            if (document.activeElement === first) {
              e.preventDefault()
              last.focus()
            }
          } else {
            if (document.activeElement === last) {
              e.preventDefault()
              first.focus()
            }
          }
        }
      }

      document.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'

      return () => {
        document.removeEventListener('keydown', handleKeyDown)
        document.body.style.overflow = ''
        previousActiveElement.current?.focus()
      }
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const frame = requestAnimationFrame(updateScrollIndicators)
    const el = scrollBodyRef.current
    const observer =
      el && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateScrollIndicators)
        : null
    if (el && observer) {
      observer.observe(el)
    }
    window.addEventListener('resize', updateScrollIndicators)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', updateScrollIndicators)
    }
  }, [isOpen, children, updateScrollIndicators])

  if (!isOpen) return null

  const hasCustomMaxWidth = className && /\bmax-w-/.test(className)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'w-full bg-surface rounded-2xl shadow-xl border border-border p-4 sm:p-6 md:p-8 relative focus:outline-none max-h-[90vh] flex flex-col',
          !hasCustomMaxWidth && 'max-w-lg',
          className
        )}
      >
        <div className="flex items-start justify-between mb-4 sm:mb-5">
          <div className="min-w-0 flex-1 pr-2">
            <h2 className="text-lg sm:text-xl font-bold text-text tracking-tight truncate">{title}</h2>
            {description && (
              <p className="text-xs sm:text-sm text-text-muted mt-0.5 sm:mt-1 leading-relaxed line-clamp-2">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-text-muted hover:text-text p-1.5 sm:p-2 rounded-xl hover:bg-page transition-colors cursor-pointer shrink-0 ml-2 sm:ml-4"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex-1 min-h-0 flex flex-col">
          {canScrollUp && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-5 bg-gradient-to-b from-surface to-transparent z-10"
            />
          )}

          <div
            ref={scrollBodyRef}
            onScroll={updateScrollIndicators}
            className={cn(
              'flex-1 px-0.5 sm:px-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]',
              bodyClassName || 'overflow-y-auto'
            )}
          >
            {children}
          </div>

          {canScrollDown && (
            <div className="pointer-events-none absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t from-surface via-surface/90 to-transparent z-10 flex items-end justify-center pb-0.5">
              <button
                type="button"
                aria-label="Scroll down for more"
                onClick={() => {
                  scrollBodyRef.current?.scrollBy({ top: 180, behavior: 'smooth' })
                }}
                className="pointer-events-auto inline-flex items-center justify-center w-6 h-6 rounded-full bg-surface border border-border shadow-xs text-text-muted hover:text-text hover:bg-surface-muted transition-colors cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
