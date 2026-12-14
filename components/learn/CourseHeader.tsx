interface CourseHeaderProps {
  title: string
  description: string
  duration?: string
  difficulty?: string
  chapterCount?: number
}

export default function CourseHeader({
  title,
  description,
  duration,
  difficulty,
  chapterCount,
}: CourseHeaderProps) {
  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-8 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-editorial text-3xl md:text-4xl font-semibold text-[var(--foreground)]">
          {title}
        </h1>
        {difficulty && (
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--muted-foreground)]">
            {difficulty}
          </span>
        )}
      </div>
      <p className="mt-4 max-w-2xl text-base md:text-lg text-[var(--muted-foreground)] leading-relaxed">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap gap-4 text-sm text-[var(--muted-foreground)]">
        {chapterCount !== undefined && <span>{chapterCount} chapters</span>}
        <span>{duration || 'Self-paced'}</span>
      </div>
    </div>
  )
}
