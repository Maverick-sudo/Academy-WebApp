import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Newspaper, Clock, BookOpen, GraduationCap } from 'lucide-react'
import { getPublications, SUBJECT_LABELS } from '@/lib/catalog'

export const metadata: Metadata = {
  title: 'Publications',
  description:
    'Long-form engineering articles, practical tutorials, technical investigations, and research notes from Academy.',
}

export default function PublicationsPage() {
  const publications = getPublications()

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header className="max-w-3xl pb-10 border-b border-[var(--border)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
          Engineering Publications
        </p>
        <h1 className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
          Articles, walkthroughs &amp; research notes
        </h1>
        <p className="mt-4 text-lg text-[var(--muted-foreground)] leading-relaxed">
          Long-form technical writing that complements the Knowledge Library — deep investigations, system architectures, and practical engineering tutorials.
        </p>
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
            Publications will host standalone engineering essays, protocol case studies, and tutorial series published from <code className="font-mono-code text-sm px-1.5 py-0.5 rounded bg-[var(--muted)]">content/publications/</code>. While the first articles are being prepared, explore the structured reference library and guided learning paths.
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
        <div className="mt-10 divide-y divide-[var(--border)]">
          {publications.map((pub) => (
            <article key={pub.slug} className="py-8">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)] mb-2">
                <span className="font-medium text-[var(--primary)]">{SUBJECT_LABELS[pub.subject]}</span>
                {pub.date && <span>· {pub.date}</span>}
                <span className="inline-flex items-center gap-1">
                  · <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {pub.readingMinutes} min read
                </span>
                {pub.series && (
                  <span className="rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] px-2.5 py-0.5 font-medium">
                    Series: {pub.series}
                  </span>
                )}
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
                <Link href={`/publications/${pub.slug}`} className="hover:text-[var(--primary)] transition-colors">
                  {pub.title}
                </Link>
              </h2>
              <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed max-w-3xl">
                {pub.description}
              </p>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-[var(--muted-foreground)]">By {pub.author}</span>
                <Link
                  href={`/publications/${pub.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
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
