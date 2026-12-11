'use client'

import { useState, useEffect } from 'react'
import { ZoomIn, X } from 'lucide-react'

interface ImageZoomProps {
  src: string
  alt: string
  className?: string
  maxHeight?: string
}

export default function ImageZoom({ src, alt, className, maxHeight = '550px' }: ImageZoomProps) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Zoom diagram: ${alt}`}
        className="group relative block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-[var(--ring)] rounded-lg"
      >
        <img
          src={src}
          alt={alt}
          className={className || 'max-w-full h-auto mx-auto'}
          style={{ maxHeight, objectFit: 'contain' }}
          loading="lazy"
        />
        <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[11px] font-medium text-white opacity-80 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          Zoom
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close zoomed view"
            className="fixed top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-white border border-slate-700 hover:bg-slate-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[95vw] overflow-auto rounded-xl bg-white dark:bg-slate-950 p-4 shadow-2xl"
          >
            <img src={src} alt={alt} className="max-w-none h-auto" />
          </div>
        </div>
      )}
    </>
  )
}
