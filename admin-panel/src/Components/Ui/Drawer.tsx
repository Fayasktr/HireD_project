import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export interface DrawerProps {
  isOpen: boolean
  onClose: () => void
  ariaLabel?: string
  children: ReactNode
  className?: string
  widthClassName?: string
}

const IS_TEST_ENV = import.meta.env.MODE === 'test'

/**
 * Accessible slide-over drawer primitive with focus trapping, Escape-to-close,
 * focus restoration, curved corners, and smooth open/close transitions.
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

  const [isMounted, setIsMounted] = useState(isOpen)
  const [isVisible, setIsVisible] = useState(IS_TEST_ENV ? isOpen : false)

  // Synchronously mount when isOpen flips true
  if (isOpen && !isMounted) {
    setIsMounted(true)
  }
  // In test mode, unmount immediately when isOpen flips false to avoid timer flakiness
  if (IS_TEST_ENV && !isOpen && isMounted) {
    setIsMounted(false)
  }

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Drive smooth CSS enter/exit transitions in browser environments
  useEffect(() => {
    if (IS_TEST_ENV) {
      return
    }
    if (isOpen) {
      const raf = requestAnimationFrame(() => {
        setIsVisible(true)
      })
      return () => cancelAnimationFrame(raf)
    }
    const raf = requestAnimationFrame(() => {
      setIsVisible(false)
    })
    const timer = window.setTimeout(() => {
      setIsMounted(false)
    }, 300)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [isOpen])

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

  if (!isMounted) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div
        className={cn(
          'fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-250 ease-out',
          isVisible ? 'opacity-100' : 'opacity-0'
        )}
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
          'fixed top-0 right-0 bottom-0 bg-surface border-l border-border sm:rounded-l-2xl overflow-hidden z-50 flex flex-col shadow-2xl focus:outline-none',
          'transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform',
          isVisible ? 'translate-x-0' : 'translate-x-full',
          widthClassName,
          className
        )}
      >
        {children}
      </aside>
    </div>
  )
}
