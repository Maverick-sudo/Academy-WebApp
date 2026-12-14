'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'

interface MobileNavDrawerProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  contentClassName?: string
  visibilityClassName?: string
}

export default function MobileNavDrawer({
  isOpen,
  onClose,
  children,
  contentClassName,
  visibilityClassName = 'md:hidden',
}: MobileNavDrawerProps) {
  useEffect(() => {
    if (!isOpen) return

    const originalOverflow = document.body.style.overflow
    const originalPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    return () => {
      document.body.style.overflow = originalOverflow
      document.body.style.paddingRight = originalPaddingRight
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className={`fixed inset-0 z-50 ${visibilityClassName}`} role="dialog" aria-modal="true" aria-label="Mobile navigation">
      <div
        className="fixed inset-0 z-50 bg-black/60"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`fixed inset-y-0 left-0 z-[60] w-full max-w-sm overflow-y-auto overscroll-contain overflow-x-hidden border-r border-[var(--border)] shadow-xl ${
          contentClassName
            ? contentClassName
            : 'bg-[var(--background)] text-[var(--foreground)]'
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-4 py-2">
          <span className="text-sm font-semibold text-[var(--foreground)]">Navigation</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-4 py-4">
          {children}
        </div>
      </div>
    </div>
  )
}
