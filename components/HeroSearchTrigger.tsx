'use client'

import { Search } from 'lucide-react'

interface HeroSearchTriggerProps {
  placeholder?: string
  suggestions?: string[]
  compact?: boolean
}

export default function HeroSearchTrigger({
  placeholder = 'Search OSPF, TCP handshakes, OWASP, Ansible, LLMs…',
  suggestions = ['OSPF', 'TCP', 'OWASP', 'Ansible', 'Attention'],
  compact = false,
}: HeroSearchTriggerProps) {
  const openSearch = (query?: string) => {
    window.dispatchEvent(new CustomEvent('academy:open-search', { detail: { query } }))
  }

  return (
    <div className={compact ? 'w-full max-w-xl' : 'w-full max-w-2xl'}>
      <button
        type="button"
        onClick={() => openSearch()}
        className="w-full min-h-[44px] flex items-center gap-3 px-4 py-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--card)] text-left text-[var(--muted-foreground)] shadow-sm hover:border-[var(--primary)] transition-colors"
      >
        <Search className="w-5 h-5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        <span className="flex-1 truncate text-sm sm:text-base">{placeholder}</span>
        <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-xs font-mono rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]">
          /
        </kbd>
      </button>

      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span>Try:</span>
          {suggestions.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => openSearch(term)}
              className="min-h-[44px] px-3.5 py-2 rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
