import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Newspaper, BookOpen, GraduationCap, Rss } from 'lucide-react'
import { getPublications, SUBJECT_LABELS } from '@/lib/catalog'
import PublicationsFilterList from '@/components/PublicationsFilterList'

export const metadata: Metadata = {
  title: 'Publications',
  description:
    'Long-form engineering articles, practical tutorials, technical investigations, and research notes from Academy.',
  alternates: {
    types: {
      'application/rss+xml': '/publications/rss.xml',
    },
  },
}

export default function PublicationsPage() {
  const publications = getPublications()

  const cardItems = publications.map((pub) => ({
    slug: pub.slug,
    title: pub.title,
    description: pub.description,
    author: pub.author,
    date: pub.date,
    readingMinutes: pub.readingMinutes,
    subject: pub.subject,
    subjectLabel: SUBJECT_LABELS[pub.subject],
    tags: pub.tags,
    series: pub.series,
  }))

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[var(--border)]">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
            Engineering Publications
          </p>
          <h1 className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
            Articles, walkthroughs &amp; research notes
          </h1>
          <p className="mt-4 text-lg text-[var(--muted-foreground)] leading-relaxed">
            Long-form technical writing that complements the Knowledge Library — deep investigations, system architectures, series, and practical tutorials.
          </p>
        </div>

        <a
          href="/publications/rss.xml"
          className="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
        >
          <Rss className="w-3.5 h-3.5" aria-hidden="true" />
          RSS Feed
        </a>
      </header>

      {publications.length === 0 ? (
        <section className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 sm:p-10">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)] mb-5">
            <Newspaper className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-editorial text-2xl font-semibold text-[var(--foreground)]">
            First edition in preparation
          </h2>
          <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
            Publications will host standalone engineering essays, protocol case studies, and tutorial series published from{' '}
            <code className="font-mono-code text-sm px-1.5 py-0.5 rounded bg-[var(--muted)]">
              content/publications/
            </code>
            . Subscribe via RSS or explore the structured reference library and guided learning paths below.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <Link
              href="/learn"
              className="group flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--primary)] transition-colors"
            >
              <div className="flex items-center gap-3">
                <GraduationCap className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-[var(--foreground)]">Learning Paths</div>
                  <div className="text-xs text-[var(--muted-foreground)]">17 structured courses</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--muted-foreground)] group-hover:text-[var(--primary)]" aria-hidden="true" />
            </Link>

            <Link
              href="/docs/study-notes"
              className="group flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--primary)] transition-colors"
            >
              <div className="flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-[var(--foreground)]">Knowledge Library</div>
                  <div className="text-xs text-[var(--muted-foreground)]">Reference documentation</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--muted-foreground)] group-hover:text-[var(--primary)]" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <PublicationsFilterList items={cardItems} />
      )}
    </div>
  )
}
