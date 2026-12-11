'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { GraduationCap, FlaskConical, Bookmark, ArrowRight } from 'lucide-react'
import { useLabProgress, readAllCourseCompletionCounts } from '@/lib/labProgress'
import { useBookmarks } from '@/lib/readingHistory'

const EMPTY_COURSE_COUNTS = { totalCompletedChapters: 0, startedCourses: 0, byCourse: {} as Record<string, number> }

let lastCourseSnapshot = EMPTY_COURSE_COUNTS
let lastCourseKey = ''

function getCourseCountsSnapshot() {
  const counts = readAllCourseCompletionCounts()
  const key = `${counts.totalCompletedChapters}:${counts.startedCourses}`
  if (key !== lastCourseKey) {
    lastCourseKey = key
    lastCourseSnapshot = counts
  }
  return lastCourseSnapshot
}

function subscribeStorage(cb: () => void) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('storage', cb)
  return () => window.removeEventListener('storage', cb)
}

interface LearningProgressOverviewProps {
  totalCourses: number
  totalChapters: number
}

export default function LearningProgressOverview({
  totalCourses,
  totalChapters,
}: LearningProgressOverviewProps) {
  const courseCounts = useSyncExternalStore(
    subscribeStorage,
    getCourseCountsSnapshot,
    () => EMPTY_COURSE_COUNTS
  )
  const labProgress = useLabProgress()
  const bookmarks = useBookmarks()
  const completedLabs = Object.keys(labProgress).length
  const pct =
    totalChapters > 0
      ? Math.min(100, Math.round((courseCounts.totalCompletedChapters / totalChapters) * 100))
      : 0

  return (
    <section
      aria-label="Your learning progress"
      className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--foreground)]">
            Your learning progress
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Stored locally in your browser across all {totalCourses} paths and interactive labs.
          </p>
        </div>
        <Link
          href="/labs/studio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] hover:underline"
        >
          Open Interactive Lab Studio
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <GraduationCap className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Chapters completed</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[var(--foreground)]">
              {courseCounts.totalCompletedChapters}
            </span>
            <span className="text-xs text-[var(--muted-foreground)]">
              / {totalChapters} ({pct}%)
            </span>
          </div>
          <progress className="progress-bar mt-2" value={pct} max={100} aria-label="Overall chapter completion" />
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <FlaskConical className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <span>Lab checkpoints solved</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[var(--foreground)]">
              {completedLabs}
            </span>
            <span className="text-xs text-[var(--muted-foreground)]">
              interactive exercises
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <Bookmark className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Saved bookmarks</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[var(--foreground)]">
              {bookmarks.length}
            </span>
            <span className="text-xs text-[var(--muted-foreground)]">
              docs &amp; chapters
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
