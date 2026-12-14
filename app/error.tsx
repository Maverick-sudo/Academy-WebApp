'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global error:', error)
  }, [error])

  return (
    <div className="max-w-4xl mx-auto px-8 py-16">
      <h1 className="font-editorial text-4xl font-bold mb-4 text-[var(--destructive)]">
        Something went wrong
      </h1>
      <p className="text-[var(--muted-foreground)] mb-6">
        {error.message || 'An unexpected error occurred'}
      </p>
      <button
        onClick={reset}
        className="px-4 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded hover:bg-[var(--primary-hover)] transition-colors"
      >
        Try again
      </button>
    </div>
  )
}
