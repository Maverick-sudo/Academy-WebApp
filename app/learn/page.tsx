import type { Metadata } from 'next'
import PathsExplorer from '@/components/learn/PathsExplorer'
import LearningProgressOverview from '@/components/learn/LearningProgressOverview'
import { getAllCourses } from '@/lib/learn'
import { inferSubject, SUBJECT_LABELS } from '@/lib/catalog'

export const metadata: Metadata = {
  title: 'Learning Paths',
  description:
    'Structured technical learning paths across networking, cybersecurity, cloud, AI/LLMs, programming, and systems.',
}

export const revalidate = 3600

export default async function LearnPage() {
  const courses = await getAllCourses()

  const pathItems = courses
    .map((course) => {
      const subject = inferSubject(`${course.slug} ${course.meta.title} ${course.meta.description}`)
      return {
        slug: course.slug,
        title: course.meta.title,
        description: course.meta.description,
        chapterCount: course.chapters.length,
        duration: course.meta.duration,
        difficulty: course.meta.difficulty,
        subject,
        subjectLabel: SUBJECT_LABELS[subject],
        hierarchy: course.meta.hierarchy,
      }
    })
    .sort((a, b) => b.chapterCount - a.chapterCount)

  const totalChapters = pathItems.reduce((sum, c) => sum + c.chapterCount, 0)

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
            Learning Paths
          </p>
          <h1 className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
            Structured curricula for real mastery
          </h1>
          <p className="mt-4 text-lg text-[var(--muted-foreground)] leading-relaxed">
            {pathItems.length} guided paths spanning {totalChapters} chapters. Filter by technical track or difficulty, track chapter completion, and move step by step.
          </p>
        </header>

        <LearningProgressOverview
          totalCourses={pathItems.length}
          totalChapters={totalChapters}
        />

        <PathsExplorer courses={pathItems} />
      </div>
    </div>
  )
}
