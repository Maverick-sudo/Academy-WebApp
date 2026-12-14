import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CourseHeader from '@/components/learn/CourseHeader'
import { getCourseChapters, getCourseMeta, getCourseSlugs } from '@/lib/learn'

export const revalidate = 3600

interface CoursePageProps {
  params: Promise<{ course: string }>
}

export async function generateStaticParams() {
  return getCourseSlugs().map(course => ({ course }))
}

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { course } = await params
  const meta = await getCourseMeta(course)

  if (!meta) {
    return { title: 'Course not found | Learn' }
  }

  return {
    title: `${meta.title} | Learn`,
    description: meta.description,
    alternates: { canonical: `/learn/${course}` },
  }
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { course } = await params
  const meta = await getCourseMeta(course)

  if (!meta) {
    notFound()
  }

  const chapters = await getCourseChapters(course)
  const firstChapter = chapters[0]

  return (
    <div className="space-y-8">
      <CourseHeader
        title={meta.title}
        description={meta.description}
        duration={meta.duration}
        difficulty={meta.difficulty}
        chapterCount={chapters.length}
      />

      {meta.hierarchy && (
        <p className="text-sm text-[var(--muted-foreground)]">
          Domain: {meta.hierarchy.domain} / Subdomain: {meta.hierarchy.subdomain} / Pathway: {meta.hierarchy.pathway}
        </p>
      )}

      {meta.publications && meta.publications.length > 0 && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
          <h2 className="font-editorial text-xl font-semibold text-[var(--foreground)]">Source publications</h2>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            Read the publications alongside the curated course notes.
          </p>
          <Link href={`/learn/${course}/publications`} className="mt-3 inline-block font-medium text-[var(--primary)] hover:text-[var(--primary-hover)]">
            View {meta.publications.length} publications →
          </Link>
        </section>
      )}

      <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[var(--foreground)]">Course chapters</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">Follow the sequence to build momentum.</p>
          </div>
          {firstChapter && (
            <Link
              href={`/learn/${course}/${firstChapter.slug}`}
              className="inline-flex items-center rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
            >
              Start course
            </Link>
          )}
        </div>

        <div className="mt-6 grid gap-3">
          {chapters.map((chapter, index) => (
            <Link
              key={chapter.slug}
              href={`/learn/${course}/${chapter.slug}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] px-4 py-4 hover:border-[var(--primary)] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-foreground)]">Chapter {index + 1}</p>
                <p className="text-base font-semibold text-[var(--foreground)]">{chapter.title}</p>
              </div>
              <span className="shrink-0 text-sm text-[var(--muted-foreground)]">{chapter.readingTimeMinutes} min</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
