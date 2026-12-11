'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { Search as SearchIcon } from 'lucide-react'

const Search = dynamic(() => import('./Search'), {
  ssr: false,
  loading: () => (
    <button
      type="button"
      className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 text-sm text-[var(--muted-foreground)] bg-[var(--surface)] border border-[var(--border)] rounded-lg"
      aria-label="Loading search"
      disabled
    >
      <SearchIcon className="w-4 h-4" aria-hidden="true" />
      <span className="hidden md:inline">Search</span>
    </button>
  ),
})

export default function SearchLauncher() {
  const [loadSearch, setLoadSearch] = useState(false)
  const [openOnLoad, setOpenOnLoad] = useState(false)
  const [initialQuery, setInitialQuery] = useState('')
  const [shortcutLabel, setShortcutLabel] = useState('Ctrl K')

  useEffect(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) {
      setShortcutLabel('⌘K')
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setLoadSearch(true)
        setOpenOnLoad(true)
      } else if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target as HTMLElement | null)?.isContentEditable
      ) {
        e.preventDefault()
        setLoadSearch(true)
        setOpenOnLoad(true)
      }
    }

    const handleOpenEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string }>).detail
      if (detail?.query) setInitialQuery(detail.query)
      setLoadSearch(true)
      setOpenOnLoad(true)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('academy:open-search', handleOpenEvent)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('academy:open-search', handleOpenEvent)
    }
  }, [])

  if (!loadSearch) {
    return (
      <button
        type="button"
        onClick={() => {
          setLoadSearch(true)
          setOpenOnLoad(true)
        }}
        aria-label={`Search Academy (${shortcutLabel})`}
        className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 text-sm text-[var(--muted-foreground)] bg-[var(--surface)] border border-[var(--border)] rounded-lg hover:border-[var(--border-strong)] hover:text-[var(--foreground)] transition-colors"
      >
        <SearchIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono font-medium bg-[var(--muted)] text-[var(--muted-foreground)] rounded border border-[var(--border)]">
          {shortcutLabel}
        </kbd>
      </button>
    )
  }

  return (
    <Search
      initialOpen={openOnLoad}
      initialQuery={initialQuery}
      enableShortcut={true}
      onCloseExternal={() => {
        setOpenOnLoad(false)
        setInitialQuery('')
      }}
    />
  )
}
