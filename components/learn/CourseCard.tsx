import Link from 'next/link'
import { BookOpen } from 'lucide-react'
import { pluralize } from '@/lib/title'

interface CourseCardProps {
  slug: string
  title: string
  description: string
  chapterCount: number
  duration?: string
  difficulty?: string
  hierarchy?: { domain: string; subdomain: string; pathway: string }
}

export default function CourseCard({
  slug,
  title,
  description,
  chapterCount,
  duration,
  difficulty,
  hierarchy,
}: CourseCardProps) {
  return (
    <Link
      href={`/learn/${slug}`}
      className="group rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm hover:shadow-md transition-all"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-xl font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
              {title}
            </h3>
            <p className="text-sm text-[var(--muted-foreground)]">
              {pluralize(chapterCount, 'chapter')}
            </p>
          </div>
        </div>
        {difficulty && (
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)]">
            {difficulty}
          </span>
        )}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-[var(--muted-foreground)]">
        {description}
      </p>
      {hierarchy && (
        <p className="mt-3 text-xs text-[var(--muted-foreground)]">
          {hierarchy.domain} / {hierarchy.subdomain} / {hierarchy.pathway}
        </p>
      )}
      <div className="mt-6 flex items-center justify-between text-sm text-[var(--muted-foreground)]">
        <span>{duration || 'Self-paced'}</span>
        <span className="font-medium text-[var(--primary)]">View course →</span>
      </div>
    </Link>
  )
}
