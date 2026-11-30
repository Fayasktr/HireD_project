import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export interface DrawerProps {
  isOpen: boolean
  onClose: () => void
  ariaLabel?: string
  children: ReactNode
  className?: string
  widthClassName?: string
}

/**
 * Accessible slide-over drawer primitive with focus trapping, Escape-to-close,
 * focus restoration, and ergonomic responsive widths.
 */
export function Drawer({
  isOpen,
  onClose,
  ariaLabel = 'Details drawer',
  children,
  className,
  widthClassName = 'w-full sm:w-[480px] lg:w-[540px]',
}: DrawerProps) {
  const drawerRef = useRef<HTMLElement>(null)
  const previousActiveElement = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) return

    previousActiveElement.current = document.activeElement as HTMLElement

    const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
    if (focusable && focusable.length > 0) {
      focusable[0].focus()
    } else {
      drawerRef.current?.focus()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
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
        } else if (document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = prevOverflow
      previousActiveElement.current?.focus()
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={cn(
          'fixed top-0 right-0 bottom-0 bg-surface border-l border-border sm:rounded-l-2xl overflow-hidden z-50 flex flex-col shadow-2xl focus:outline-none animate-in slide-in-from-right duration-200',
          widthClassName,
          className
        )}
      >
        {children}
      </aside>
    </div>
  )
}
