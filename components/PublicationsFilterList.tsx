'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Clock, Layers, Tag } from 'lucide-react'
import type { CatalogSubject } from '@/lib/catalog'

export interface PublicationCardItem {
  slug: string
  title: string
  description: string
  author: string
  date: string
  readingMinutes: number
  subject: CatalogSubject
  subjectLabel: string
  tags: string[]
  series?: string
}

export default function PublicationsFilterList({ items }: { items: PublicationCardItem[] }) {
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedSeries, setSelectedSeries] = useState<string>('all')
  const [selectedTag, setSelectedTag] = useState<string>('all')

  const subjects = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of items) map.set(item.subject, item.subjectLabel)
    return Array.from(map.entries())
  }, [items])

  const seriesList = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) if (item.series) set.add(item.series)
    return Array.from(set).sort()
  }, [items])

  const tags = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) for (const t of item.tags) set.add(t)
    return Array.from(set).sort()
  }, [items])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (selectedSubject !== 'all' && item.subject !== selectedSubject) return false
      if (selectedSeries !== 'all' && item.series !== selectedSeries) return false
      if (selectedTag !== 'all' && !item.tags.includes(selectedTag)) return false
      return true
    })
  }, [items, selectedSubject, selectedSeries, selectedTag])

  const hasFilters = selectedSubject !== 'all' || selectedSeries !== 'all' || selectedTag !== 'all'

  return (
    <div className="mt-8">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center gap-3 pb-6 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by subject">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
              selectedSubject === 'all'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-medium'
                : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            All ({items.length})
          </button>
          {subjects.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedSubject(key)}
              className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
                selectedSubject === key
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-medium'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
          {seriesList.length > 0 && (
            <select
              aria-label="Filter by series"
              value={selectedSeries}
              onChange={(e) => setSelectedSeries(e.target.value)}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
            >
              <option value="all">All series</option>
              {seriesList.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          {tags.length > 0 && (
            <select
              aria-label="Filter by tag"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
            >
              <option value="all">All tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedSubject('all')
                setSelectedSeries('all')
                setSelectedTag('all')
              }}
              className="min-h-[44px] px-2 text-xs text-[var(--primary)] hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Article List */}
      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">
          No publications match the active filters.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {filtered.map((pub) => (
            <article key={pub.slug} className="py-8">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)] mb-2">
                <span className="font-medium text-[var(--primary)]">{pub.subjectLabel}</span>
                {pub.date && <span>· {pub.date}</span>}
                <span className="inline-flex items-center gap-1">
                  · <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {pub.readingMinutes} min read
                </span>
                {pub.series && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] px-2.5 py-0.5 font-medium">
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    {pub.series}
                  </span>
                )}
              </div>

              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
                <Link
                  href={`/publications/${pub.slug}`}
                  className="hover:text-[var(--primary)] transition-colors"
                >
                  {pub.title}
                </Link>
              </h2>

              <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed max-w-3xl">
                {pub.description}
              </p>

              {pub.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {pub.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                      <Tag className="w-3 h-3" aria-hidden="true" />
                      {tag}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-[var(--muted-foreground)]">By {pub.author}</span>
                <Link
                  href={`/publications/${pub.slug}`}
                  className="inline-flex min-h-[44px] items-center gap-1 font-medium text-[var(--primary)] hover:underline"
                >
                  Read article
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
