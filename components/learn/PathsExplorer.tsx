'use client'

import { useMemo, useState } from 'react'
import CourseCard from './CourseCard'
import type { CatalogSubject } from '@/lib/catalog'

export interface PathListItem {
  slug: string
  title: string
  description: string
  chapterCount: number
  duration?: string
  difficulty?: string
  subject: CatalogSubject
  subjectLabel: string
  hierarchy?: {
    domain: string
    subdomain: string
    pathway: string
  }
}

export default function PathsExplorer({ courses }: { courses: PathListItem[] }) {
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all')

  const subjectOptions = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>()
    for (const c of courses) {
      const existing = counts.get(c.subject)
      if (existing) existing.count++
      else counts.set(c.subject, { label: c.subjectLabel, count: 1 })
    }
    return Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count)
  }, [courses])

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (selectedSubject !== 'all' && c.subject !== selectedSubject) return false
      if (
        selectedDifficulty !== 'all' &&
        (c.difficulty || '').toLowerCase() !== selectedDifficulty.toLowerCase()
      ) {
        return false
      }
      return true
    })
  }, [courses, selectedSubject, selectedDifficulty])

  const groupedBySubject = useMemo(() => {
    const groups = new Map<string, { label: string; items: PathListItem[] }>()
    for (const course of filtered) {
      if (!groups.has(course.subject)) {
        groups.set(course.subject, { label: course.subjectLabel, items: [] })
      }
      groups.get(course.subject)!.items.push(course)
    }
    return Array.from(groups.entries()).sort((a, b) => b[1].items.length - a[1].items.length)
  }, [filtered])

  return (
    <div className="mt-10 space-y-10">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 pb-6 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter paths by subject">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
              selectedSubject === 'all'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-medium'
                : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            All tracks ({courses.length})
          </button>
          {subjectOptions.map(([key, { label, count }]) => (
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
              {label} ({count})
            </button>
          ))}
        </div>

        <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter paths by difficulty"
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="min-h-[44px] w-full sm:w-auto rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
          >
            <option value="all">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      </div>

      {/* Grouped tracks */}
      {groupedBySubject.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">
          No learning paths match those filters.
        </p>
      ) : (
        <div className="space-y-12">
          {groupedBySubject.map(([subjectKey, group]) => (
            <section key={subjectKey} aria-labelledby={`track-${subjectKey}`}>
              <div className="flex items-baseline justify-between gap-4 mb-5">
                <h2
                  id={`track-${subjectKey}`}
                  className="font-editorial text-2xl font-semibold text-[var(--foreground)]"
                >
                  {group.label}
                </h2>
                <span className="text-xs text-[var(--muted-foreground)]">
                  {group.items.length} {group.items.length === 1 ? 'path' : 'paths'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {group.items.map((course) => (
                  <CourseCard
                    key={course.slug}
                    slug={course.slug}
                    title={course.title}
                    description={course.description}
                    chapterCount={course.chapterCount}
                    duration={course.duration}
                    difficulty={course.difficulty}
                    hierarchy={course.hierarchy}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
