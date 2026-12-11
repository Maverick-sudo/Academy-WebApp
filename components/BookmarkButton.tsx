'use client'

import { Bookmark, BookmarkCheck } from 'lucide-react'
import { toggleBookmark, useBookmarks, type SavedItemKind } from '@/lib/readingHistory'

interface BookmarkButtonProps {
  href: string
  title: string
  kind: SavedItemKind
  subject?: string
}

export default function BookmarkButton({ href, title, kind, subject }: BookmarkButtonProps) {
  const bookmarks = useBookmarks()
  const saved = bookmarks.some((item) => item.href === href)

  return (
    <button
      type="button"
      onClick={() => toggleBookmark({ href, title, kind, subject })}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from bookmarks` : `Bookmark ${title}`}
      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
        saved
          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--primary)]/40'
          : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)]'
      }`}
    >
      {saved ? (
        <BookmarkCheck className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
      ) : (
        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  )
}
