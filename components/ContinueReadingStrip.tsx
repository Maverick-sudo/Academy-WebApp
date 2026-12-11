'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Bookmark, Clock, Trash2, ArrowRight } from 'lucide-react'
import {
  useBookmarks,
  useRecentlyViewed,
  clearRecentlyViewed,
  toggleBookmark,
} from '@/lib/readingHistory'

export default function ContinueReadingStrip() {
  const recent = useRecentlyViewed()
  const bookmarks = useBookmarks()
  const [tab, setTab] = useState<'recent' | 'saved'>('recent')

  if (recent.length === 0 && bookmarks.length === 0) {
    return null
  }

  const activeTab =
    tab === 'recent' && recent.length === 0
      ? 'saved'
      : tab === 'saved' && bookmarks.length === 0
        ? 'recent'
        : tab

  const items = activeTab === 'recent' ? recent.slice(0, 4) : bookmarks.slice(0, 6)

  return (
    <section
      aria-labelledby="continue-reading-heading"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <h2 id="continue-reading-heading" className="text-base font-semibold text-[var(--foreground)]">
            Your workspace
          </h2>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('recent')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                activeTab === 'recent'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-medium'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Recent ({recent.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                activeTab === 'saved'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-medium'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              Saved ({bookmarks.length})
            </button>
          </div>
        </div>

        {activeTab === 'recent' && recent.length > 0 && (
          <button
            type="button"
            onClick={() => clearRecentlyViewed()}
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear history
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => (
          <div
            key={item.href}
            className="group relative flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[var(--primary)] font-medium">
                <span>{item.kind}</span>
                {activeTab === 'saved' && (
                  <button
                    type="button"
                    onClick={() => toggleBookmark(item)}
                    aria-label={`Remove ${item.title} from saved`}
                    className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                  >
                    ×
                  </button>
                )}
              </div>
              <Link
                href={item.href}
                className="mt-1.5 block text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] line-clamp-2"
              >
                {item.title}
              </Link>
            </div>
            <Link
              href={item.href}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--muted-foreground)] group-hover:text-[var(--primary)]"
            >
              Continue
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  )
}
