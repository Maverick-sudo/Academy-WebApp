'use client'

import { useState, useEffect, useRef, useMemo, useCallback, Fragment } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Search as SearchIcon,
  X,
  BookOpen,
  GraduationCap,
  FileText,
  FolderGit2,
  Newspaper,
  CornerDownLeft,
} from 'lucide-react'

type ResultKind = 'doc' | 'course' | 'chapter' | 'project' | 'publication'

interface SearchDocument {
  id: string
  kind: ResultKind
  title: string
  description?: string
  href: string
  slug: string
  subject: string
  difficulty?: string
  courseTitle?: string
  headings?: string[]
  content?: string
}

interface SearchResult {
  id: string
  kind: ResultKind
  title: string
  description?: string
  href: string
  subject: string
  difficulty?: string
  courseTitle?: string
  matchedHeading?: string
  excerpt: string
  score: number
}

interface SearchProps {
  initialOpen?: boolean
  initialQuery?: string
  enableShortcut?: boolean
  onCloseExternal?: () => void
}

const KIND_META: Record<ResultKind, { label: string; shortLabel: string }> = {
  doc: { label: 'Documentation', shortLabel: 'Docs' },
  course: { label: 'Learning Paths', shortLabel: 'Paths' },
  chapter: { label: 'Path Chapters', shortLabel: 'Chapters' },
  project: { label: 'Projects & Labs', shortLabel: 'Projects' },
  publication: { label: 'Publications', shortLabel: 'Publications' },
}

const KIND_ORDER: ResultKind[] = ['doc', 'course', 'chapter', 'project', 'publication']

const SUBJECT_OPTIONS = [
  { value: 'all', label: 'All subjects' },
  { value: 'networking', label: 'Networking' },
  { value: 'security', label: 'Cybersecurity' },
  { value: 'cloud', label: 'Cloud' },
  { value: 'programming', label: 'Programming' },
  { value: 'ai', label: 'AI & LLMs' },
  { value: 'databases', label: 'Databases' },
  { value: 'architecture', label: 'Architecture' },
  { value: 'systems', label: 'Systems' },
]

// Module-level singleton cache so manifest & shards are fetched at most once per session
let cachedDocsPromise: Promise<SearchDocument[]> | null = null

function loadAllSearchDocs(): Promise<SearchDocument[]> {
  if (!cachedDocsPromise) {
    cachedDocsPromise = (async () => {
      const manifestRes = await fetch('/search-index-manifest.json', {
        cache: 'default',
      })
      if (!manifestRes.ok) {
        throw new Error(`Failed to fetch search manifest (${manifestRes.status})`)
      }
      const manifest = await manifestRes.json()
      const files: Record<string, string> = manifest?.files ?? {}
      const entries = Object.values(files)

      const settled = await Promise.allSettled(
        entries.map(async (filename) => {
          const res = await fetch(`/${filename}`, { cache: 'force-cache' })
          if (!res.ok) return []
          const data = await res.json()
          return Array.isArray(data) ? (data as SearchDocument[]) : []
        })
      )

      const docs: SearchDocument[] = []
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          docs.push(...item.value)
        }
      }
      return docs
    })().catch((err) => {
      cachedDocsPromise = null
      throw err
    })
  }
  return cachedDocsPromise
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
  if (!terms.length || !text) return <>{text}</>

  const regex = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi')
  const parts = text.split(regex)

  return (
    <>
      {parts.map((part, i) =>
        terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
          <mark
            key={i}
            className="rounded-sm bg-[var(--accent-soft)] px-0.5 text-[var(--accent-ink)] font-medium"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  )
}

function KindIcon({ kind, className }: { kind: ResultKind; className?: string }) {
  switch (kind) {
    case 'doc':
      return <BookOpen className={className} aria-hidden="true" />
    case 'course':
      return <GraduationCap className={className} aria-hidden="true" />
    case 'chapter':
      return <FileText className={className} aria-hidden="true" />
    case 'project':
      return <FolderGit2 className={className} aria-hidden="true" />
    case 'publication':
      return <Newspaper className={className} aria-hidden="true" />
  }
}

function performLocalSearch(
  docs: SearchDocument[],
  rawQuery: string,
  filters: { kind: string; subject: string; difficulty: string }
): SearchResult[] {
  const queryLower = rawQuery.trim().toLowerCase()
  if (!queryLower) return []

  const terms = queryLower.split(/\s+/).filter(Boolean)
  const results: SearchResult[] = []

  for (const doc of docs) {
    if (!doc?.href) continue
    if (filters.kind !== 'all' && doc.kind !== filters.kind) continue
    if (filters.subject !== 'all' && doc.subject !== filters.subject) continue
    if (filters.difficulty !== 'all' && doc.difficulty !== filters.difficulty) continue

    const title = doc.title || ''
    const description = doc.description || ''
    const content = doc.content || ''
    const headings = doc.headings || []

    const titleLower = title.toLowerCase()
    const descLower = description.toLowerCase()
    const contentLower = content.toLowerCase()
    const headingsLower = headings.map((h) => h.toLowerCase())

    let matchedAll = true
    let score = 0
    let matchedHeading: string | undefined

    for (const term of terms) {
      let hit = false
      if (titleLower.includes(term)) {
        hit = true
        score += 20
        if (titleLower === queryLower) score += 25
        else if (titleLower.startsWith(term)) score += 10
      }
      const hIdx = headingsLower.findIndex((h) => h.includes(term))
      if (hIdx !== -1) {
        hit = true
        score += 12
        if (!matchedHeading) matchedHeading = headings[hIdx]
      }
      if (descLower.includes(term)) {
        hit = true
        score += 6
      }
      if (contentLower.includes(term)) {
        hit = true
        score += 2
      }
      if (!hit) {
        matchedAll = false
        break
      }
    }

    if (!matchedAll) continue

    let excerpt = ''
    let idx = contentLower.indexOf(queryLower)
    if (idx === -1) idx = contentLower.indexOf(terms[0])
    if (idx !== -1 && content.length > 0) {
      const start = Math.max(0, idx - 60)
      const end = Math.min(content.length, idx + 140)
      excerpt =
        (start > 0 ? '…' : '') +
        content.slice(start, end).trim() +
        (end < content.length ? '…' : '')
    } else if (description) {
      excerpt = description
    } else if (content.length > 0) {
      excerpt = content.slice(0, 160).trim() + (content.length > 160 ? '…' : '')
    }

    results.push({
      id: doc.id || doc.href,
      kind: doc.kind,
      title,
      description: description || undefined,
      href: doc.href,
      subject: doc.subject,
      difficulty: doc.difficulty,
      courseTitle: doc.courseTitle,
      matchedHeading,
      excerpt,
      score,
    })
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 40)
}

export default function Search({
  initialOpen = false,
  initialQuery = '',
  enableShortcut = true,
  onCloseExternal,
}: SearchProps) {
  const [isOpen, setIsOpen] = useState(initialOpen)
  const [query, setQuery] = useState(initialQuery)
  const [kindFilter, setKindFilter] = useState<string>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all')
  const [results, setResults] = useState<SearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [shortcutLabel, setShortcutLabel] = useState('Ctrl K')

  const inputRef = useRef<HTMLInputElement>(null)
  const workerRef = useRef<Worker | null>(null)
  const docsRef = useRef<SearchDocument[] | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) {
      setShortcutLabel('⌘K')
    }
  }, [])

  // Initialize Web Worker
  useEffect(() => {
    if (typeof window !== 'undefined' && window.Worker) {
      const worker = new Worker('/search.worker.js')
      workerRef.current = worker

      worker.onmessage = (event) => {
        const { type, results: workerResults } = event.data
        if (type === 'RESULTS') {
          setResults(workerResults)
          setSelectedIndex(0)
          setIsLoading(false)
        }
      }

      worker.onerror = () => {
        workerRef.current = null
        setIsLoading(false)
      }

      return () => {
        worker.terminate()
        workerRef.current = null
      }
    }
  }, [])

  const closeModal = useCallback(() => {
    setIsOpen(false)
    setQuery('')
    setResults([])
    setSelectedIndex(0)
    onCloseExternal?.()
  }, [onCloseExternal])

  useEffect(() => {
    if (initialOpen) {
      setIsOpen(true)
      if (initialQuery) setQuery(initialQuery)
    }
  }, [initialOpen, initialQuery])

  // Global custom event & keyboard shortcuts
  useEffect(() => {
    const handleOpenEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string }>).detail
      setIsOpen(true)
      if (detail?.query) setQuery(detail.query)
    }
    window.addEventListener('academy:open-search', handleOpenEvent)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault()
        closeModal()
        return
      }
      if (!enableShortcut) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsOpen((prev) => !prev)
      } else if (
        e.key === '/' &&
        !isOpen &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target as HTMLElement | null)?.isContentEditable
      ) {
        e.preventDefault()
        setIsOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('academy:open-search', handleOpenEvent)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [enableShortcut, isOpen, closeModal])

  // Focus input and preload index when modal opens
  useEffect(() => {
    if (!isOpen) return
    inputRef.current?.focus()
    if (!docsRef.current) {
      loadAllSearchDocs()
        .then((docs) => {
          docsRef.current = docs
        })
        .catch((err) => console.error('Failed to preload search index:', err))
    }
  }, [isOpen])

  // Run search when query or filters change
  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)

    const timer = setTimeout(async () => {
      try {
        const docs = docsRef.current ?? (await loadAllSearchDocs())
        docsRef.current = docs
        if (cancelled) return

        const filters = {
          kind: kindFilter,
          subject: subjectFilter,
          difficulty: difficultyFilter,
        }

        if (workerRef.current) {
          workerRef.current.postMessage({
            type: 'SEARCH',
            docs,
            query: trimmed,
            filters,
          })
        } else {
          const local = performLocalSearch(docs, trimmed, filters)
          setResults(local)
          setSelectedIndex(0)
          setIsLoading(false)
        }
      } catch (err) {
        console.error('Search error:', err)
        if (!cancelled) {
          setResults([])
          setIsLoading(false)
        }
      }
    }, 140)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, kindFilter, subjectFilter, difficultyFilter])

  // Group results by kind in canonical order, while preserving flat index for keyboard nav
  const groupedResults = useMemo(() => {
    const groups: Array<{ kind: ResultKind; items: Array<SearchResult & { flatIndex: number }> }> = []
    let flatIndex = 0
    for (const kind of KIND_ORDER) {
      const items = results.filter((r) => r.kind === kind)
      if (items.length > 0) {
        groups.push({
          kind,
          items: items.map((item) => ({ ...item, flatIndex: flatIndex++ })),
        })
      }
    }
    return groups
  }, [results])

  const flatResults = useMemo(
    () => groupedResults.flatMap((g) => g.items),
    [groupedResults]
  )

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.min(prev + 1, Math.max(0, flatResults.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter' && flatResults[selectedIndex]) {
      e.preventDefault()
      router.push(flatResults[selectedIndex].href)
      closeModal()
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Search Academy (${shortcutLabel})`}
        className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 text-sm text-[var(--muted-foreground)] bg-[var(--surface)] border border-[var(--border)] rounded-lg hover:border-[var(--border-strong)] hover:text-[var(--foreground)] transition-colors"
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Academy"
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={closeModal}
        aria-hidden="true"
      />

      {/* Modal panel */}
      <div className="relative z-10 w-full max-w-2xl rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-2xl overflow-hidden">
        {/* Input bar */}
        <div className="flex items-center gap-3 px-4 border-b border-[var(--border)]">
          <SearchIcon className="w-5 h-5 text-[var(--muted-foreground)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search docs, learning paths, chapters, labs…"
            aria-label="Search docs, learning paths, chapters, and labs"
            className="flex-1 py-4 bg-transparent outline-none text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] text-base"
          />
          {isLoading && (
            <div
              className="h-4 w-4 rounded-full border-2 border-[var(--border)] border-t-[var(--primary)] animate-spin"
              aria-label="Searching"
            />
          )}
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close search"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter chips */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface)] text-xs">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by content type">
            {(['all', ...KIND_ORDER] as const).map((k) => {
              const active = kindFilter === k
              const label = k === 'all' ? 'All' : KIND_META[k].shortLabel
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-full border transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-medium'
                      : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
            >
              {SUBJECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
            >
              <option value="all">Any level</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[var(--border)]">
          {query.trim().length < 2 && (
            <div className="px-5 py-8 text-center text-sm text-[var(--muted-foreground)]">
              Try searching for{' '}
              {['OSPF', 'TCP handshake', 'OWASP', 'Ansible', 'Attention'].map((term, idx) => (
                <Fragment key={term}>
                  {idx > 0 && ', '}
                  <button
                    type="button"
                    onClick={() => setQuery(term)}
                    className="underline decoration-dotted underline-offset-4 text-[var(--foreground)] hover:text-[var(--primary)]"
                  >
                    {term}
                  </button>
                </Fragment>
              ))}
            </div>
          )}

          {query.trim().length >= 2 && !isLoading && flatResults.length === 0 && (
            <div className="px-5 py-10 text-center text-sm text-[var(--muted-foreground)]">
              No matches for &ldquo;{query}&rdquo; with the current filters.
            </div>
          )}

          {groupedResults.map((group) => (
            <div key={group.kind} className="py-2">
              <div className="flex items-center justify-between px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                <span>{KIND_META[group.kind].label}</span>
                <span>{group.items.length}</span>
              </div>
              {group.items.map((result) => {
                const isSelected = result.flatIndex === selectedIndex
                return (
                  <Link
                    key={result.id}
                    href={result.href}
                    onClick={closeModal}
                    onMouseEnter={() => setSelectedIndex(result.flatIndex)}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)]'
                        : 'hover:bg-[var(--muted)]'
                    }`}
                  >
                    <KindIcon
                      kind={result.kind}
                      className="w-4 h-4 mt-1 shrink-0 text-[var(--primary)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-[var(--foreground)]">
                          <HighlightText text={result.title} query={query} />
                        </span>
                        <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-[var(--muted)] text-[var(--muted-foreground)]">
                          {result.subject}
                        </span>
                        {result.difficulty && (
                          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-[var(--muted)] text-[var(--muted-foreground)]">
                            {result.difficulty}
                          </span>
                        )}
                      </div>
                      {result.courseTitle && (
                        <div className="text-xs text-[var(--muted-foreground)] mt-0.5">
                          Path: {result.courseTitle}
                          {result.matchedHeading ? ` · § ${result.matchedHeading}` : ''}
                        </div>
                      )}
                      {!result.courseTitle && result.matchedHeading && (
                        <div className="text-xs text-[var(--muted-foreground)] mt-0.5">
                          Section: {result.matchedHeading}
                        </div>
                      )}
                      {result.excerpt && (
                        <p className="mt-1 text-xs text-[var(--muted-foreground)] line-clamp-2">
                          <HighlightText text={result.excerpt} query={query} />
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <CornerDownLeft className="w-4 h-4 mt-1 shrink-0 text-[var(--muted-foreground)]" aria-hidden="true" />
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--muted-foreground)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-[var(--card)] rounded border border-[var(--border)] font-mono">↑↓</kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-[var(--card)] rounded border border-[var(--border)] font-mono">↵</kbd>
              Open
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-[var(--card)] rounded border border-[var(--border)] font-mono">Esc</kbd>
              Close
            </span>
          </div>
          {flatResults.length > 0 && (
            <span>{flatResults.length} {flatResults.length === 1 ? 'result' : 'results'}</span>
          )}
        </div>
      </div>
    </div>
  )
}
