'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useSelectedLayoutSegment } from 'next/navigation'
import { CheckCircle2, List, RotateCcw } from 'lucide-react'
import type { CourseMeta, LearnChapter } from '@/lib/learn'
import { useCourseProgress } from '@/lib/learnProgress'
import { cn } from '@/lib/utils'
import MobileNavDrawer from '@/components/MobileNavDrawer'

interface ChapterSidebarProps {
  courseSlug: string
  courseTitle: string
  chapters: LearnChapter[]
  publications?: CourseMeta['publications']
}

export default function ChapterSidebar({
  courseSlug,
  courseTitle,
  chapters,
  publications,
}: ChapterSidebarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const activeChapter = useSelectedLayoutSegment()
  const pathname = usePathname()
  const normalizedPath = pathname.replace(/\/+$/, '')
  const publicationsPath = `/learn/${courseSlug}/publications`
  const isPublicationsRoute = normalizedPath === publicationsPath || normalizedPath.startsWith(`${publicationsPath}/`)
  const { completedCount, isCompleted, markCompleted, resetProgress, isHydrated } = useCourseProgress(courseSlug)

  useEffect(() => {
    if (activeChapter && chapters.some(chapter => chapter.slug === activeChapter)) {
      markCompleted(activeChapter)
    }
  }, [activeChapter, chapters, markCompleted])

  useEffect(() => {
    const handler = () => {
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1280
      if (!isDesktop) {
        setIsOpen(true)
      }
    }

    window.addEventListener('academy:toggle-sidebar', handler)
    return () => window.removeEventListener('academy:toggle-sidebar', handler)
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const originalOverflow = document.body.style.overflow
    const originalPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = originalOverflow
      document.body.style.paddingRight = originalPaddingRight
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  const progressLabel = useMemo(() => {
    if (!isHydrated) return 'Loading progress...'
    return `${completedCount}/${chapters.length} completed`
  }, [completedCount, chapters.length, isHydrated])

  const chapterList = (
    <div className="flex h-full flex-col">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-foreground)]">Course</p>
        <h2 className="font-editorial text-lg font-semibold text-[var(--foreground)]">{courseTitle}</h2>
        <p className="text-sm text-[var(--muted-foreground)]">{progressLabel}</p>
      </div>

      <div className="mt-6 flex-1 min-h-0 overflow-y-auto pr-2">
      <ol className="space-y-2">
        {chapters.map((chapter, index) => {
          const isActive = chapter.slug === activeChapter
          const completed = isCompleted(chapter.slug)

          return (
            <li key={chapter.slug}>
              <Link
                href={`/learn/${courseSlug}/${chapter.slug}`}
                onClick={() => setIsOpen(false)}
                className={cn(
                  'flex items-start gap-3 rounded-2xl border px-4 py-3 transition-colors',
                  isActive
                    ? 'border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border)] hover:border-[var(--primary)]',
                )}
              >
                <div className={cn(
                  'mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                  completed
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                    : 'bg-[var(--muted)] text-[var(--muted-foreground)]',
                )}>
                  {completed ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-[var(--foreground)]">{chapter.title}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">{chapter.readingTimeMinutes} min read</p>
                </div>
              </Link>
            </li>
          )
        })}
      </ol>

      {publications && publications.length > 0 && (
        <details className="mt-6" key={isPublicationsRoute ? 'publications-active' : 'publications-inactive'} open={isPublicationsRoute ? true : undefined}>
          <summary className="cursor-pointer rounded-lg px-2 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]">
            Publications
          </summary>
          <ul className="mt-2 space-y-2">
            <li>
              <Link
                href={publicationsPath}
                onClick={() => setIsOpen(false)}
                aria-current={normalizedPath === publicationsPath ? 'page' : undefined}
                className={cn(
                  'block rounded-xl border px-4 py-3 text-sm',
                  normalizedPath === publicationsPath
                    ? 'border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border)] hover:border-[var(--primary)]',
                )}
              >
                All publications
              </Link>
            </li>
            {publications.map((publication, index) => {
              const href = `${publicationsPath}/${publication.slug}`
              const isActive = normalizedPath === href
              return (
                <li key={publication.slug}>
                  <Link
                    href={href}
                    onClick={() => setIsOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'block rounded-xl border px-4 py-3 text-sm',
                      isActive
                        ? 'border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border)] hover:border-[var(--primary)]',
                    )}
                  >
                    <span className="block text-xs text-[var(--muted-foreground)]">Publication {String(index + 1).padStart(2, '0')}</span>
                    <span className="mt-1 block">{publication.title}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </details>
      )}
      </div>

      <button
        type="button"
        onClick={resetProgress}
        className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)]"
      >
        <RotateCcw className="h-4 w-4" />
        Reset progress
      </button>
    </div>
  )

  return (
    <>
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
        >
          <List className="h-4 w-4" />
          {publications?.length ? 'Chapters & publications' : 'Chapters'}
        </button>
      </div>

      <aside className="hidden lg:flex lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] lg:flex-col lg:rounded-3xl lg:border lg:border-[var(--border)] lg:bg-[var(--card)] lg:p-6">
        {chapterList}
      </aside>

      {isOpen && (
        <MobileNavDrawer
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          contentClassName="bg-[var(--background)] text-[var(--foreground)]"
          visibilityClassName="lg:hidden"
        >
          <div className="min-h-full h-full w-full p-6">
            <button type="button" onClick={() => setIsOpen(false)} className="mb-4 inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--primary)] hover:text-[var(--primary-hover)]">
              Close navigation
            </button>
            {chapterList}
          </div>
        </MobileNavDrawer>
      )}
    </>
  )
}
