import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, Newspaper, FlaskConical, ExternalLink } from 'lucide-react'
import Profile from '@/components/Profile'

export const metadata: Metadata = {
  title: 'About',
  description:
    'The philosophy behind Academy, author profile, engineering background, and how to contribute.',
}

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-16">
      <header className="max-w-3xl space-y-4 pb-10 border-b border-[var(--border)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
          About Academy
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
          Built to turn technical reading into real mastery
        </h1>
        <p className="text-lg text-[var(--muted-foreground)] leading-relaxed">
          Academy started as a structured collection of networking, cybersecurity, and software engineering study notes. It is evolving into a unified learning studio where documentation, long-form publications, learning paths, and practical labs reinforce one another.
        </p>
      </header>

      {/* Philosophy */}
      <section aria-labelledby="philosophy-heading" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <h2 id="philosophy-heading" className="sr-only">Platform philosophy</h2>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6">
          <BookOpen className="w-5 h-5 text-[var(--primary)] mb-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[var(--foreground)]">Reference with clarity</h3>
          <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
            Documentation prioritizes hierarchy, diagrams, fast search, and cross-links across subjects.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6">
          <Newspaper className="w-5 h-5 text-[var(--primary)] mb-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[var(--foreground)]">Editorial depth</h3>
          <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
            Publications and tutorials explain not just what commands to run, but how systems behave underneath.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6">
          <FlaskConical className="w-5 h-5 text-[var(--primary)] mb-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[var(--foreground)]">Practical execution</h3>
          <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
            Labs pair theory with topologies, fault injection, and real troubleshooting workflows.
          </p>
        </div>
      </section>

      {/* Author Profile */}
      <section aria-labelledby="author-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 id="author-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
              Author &amp; Maintainer
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Background in network engineering, cybersecurity, and full-stack software systems.
            </p>
          </div>
          <a
            href="https://github.com/Maverick-sudo"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
          >
            GitHub Profile
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
        <Profile />
      </section>

      {/* Contribution / Contact */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Spotted an error or want to contribute?</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Every documentation page is Git-backed. Open an issue or submit a pull request on GitHub.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="https://github.com/Maverick-sudo/Academy-WebApp/issues/new"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Open an issue
          </a>
          <Link
            href="/docs/study-notes"
            className="inline-flex items-center px-4 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-sm font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors"
          >
            Browse docs
          </Link>
        </div>
      </section>
    </div>
  )
}
