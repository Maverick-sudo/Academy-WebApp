import Link from 'next/link'
import { ArrowLeft, BookOpen, GraduationCap, FlaskConical, Newspaper } from 'lucide-react'
import HeroSearchTrigger from '@/components/HeroSearchTrigger'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
      <p className="text-xs font-mono uppercase tracking-widest text-[var(--primary)]">
        Error 404
      </p>
      <h1 className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
        Page not found
      </h1>
      <p className="mt-4 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
        The page you requested does not exist or may have moved. Search across all documentation and learning paths below, or jump to a section.
      </p>

      <div className="mt-8">
        <HeroSearchTrigger compact placeholder="Search Academy documentation and paths…" />
      </div>

      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/docs/study-notes"
          className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
        >
          <BookOpen className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-[var(--foreground)]">Documentation</div>
            <div className="text-xs text-[var(--muted-foreground)]">Structured technical notes</div>
          </div>
        </Link>
        <Link
          href="/learn"
          className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
        >
          <GraduationCap className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-[var(--foreground)]">Learning Paths</div>
            <div className="text-xs text-[var(--muted-foreground)]">Guided step-by-step courses</div>
          </div>
        </Link>
        <Link
          href="/publications"
          className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
        >
          <Newspaper className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-[var(--foreground)]">Publications</div>
            <div className="text-xs text-[var(--muted-foreground)]">Engineering articles &amp; notes</div>
          </div>
        </Link>
        <Link
          href="/labs"
          className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
        >
          <FlaskConical className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-[var(--foreground)]">Labs</div>
            <div className="text-xs text-[var(--muted-foreground)]">Practical environments catalogue</div>
          </div>
        </Link>
      </div>

      <div className="mt-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Return to Explore
        </Link>
      </div>
    </div>
  )
}
