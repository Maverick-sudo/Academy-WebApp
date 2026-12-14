import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'

interface ChapterLink {
  slug: string
  title: string
}

interface PrevNextNavProps {
  courseSlug: string
  previous?: ChapterLink | null
  next?: ChapterLink | null
}

export default function PrevNextNav({ courseSlug, previous, next }: PrevNextNavProps) {
  return (
    <div className="sticky bottom-0 z-10 mt-8 border-t border-[var(--border)] bg-[var(--background)]/95 backdrop-blur px-4 py-4 rounded-b-2xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {previous ? (
          <Link
            href={`/learn/${courseSlug}/${previous.slug}`}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {previous.title}
          </Link>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--muted-foreground)] opacity-60">
            <ArrowLeft className="h-4 w-4" />
            Previous
          </span>
        )}

        {next ? (
          <Link
            href={`/learn/${courseSlug}/${next.slug}`}
            className="inline-flex items-center justify-end gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
          >
            {next.title}
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <span className="inline-flex items-center justify-end gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--muted-foreground)] opacity-60">
            Next
            <ArrowRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </div>
  )
}
