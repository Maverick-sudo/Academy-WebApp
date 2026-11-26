import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCourseMeta, getCourseSlugs } from '@/lib/learn'

export async function generateStaticParams() {
  const courses = getCourseSlugs()
  const params: Array<{ course: string }> = []
  for (const course of courses) {
    const meta = await getCourseMeta(course)
    if (meta?.publications?.length) params.push({ course })
  }
  return params
}

export default async function PublicationsPage({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params
  const meta = await getCourseMeta(course)
  if (!meta?.publications?.length) notFound()

  return (
    <section className="space-y-6">
      <Link href={`/learn/${course}`} className="text-sm text-blue-600 dark:text-blue-400">
        ← {meta.title}
      </Link>
      {meta.hierarchy && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {meta.hierarchy.domain} / {meta.hierarchy.subdomain} / {meta.hierarchy.pathway}
        </p>
      )}
      <h1 className="text-3xl font-semibold">Source publications</h1>
      <p className="text-slate-600 dark:text-slate-300">
        These publications accompany the curated course notes. Some illustrations remain placeholders;
        source evidence labels and unresolved corrections should be read in context.
      </p>
      <ol className="space-y-3">
        {meta.publications.map((publication, index) => (
          <li key={publication.slug}>
            <Link href={`/learn/${course}/publications/${publication.slug}`} className="block rounded-2xl border border-slate-200 p-4 hover:border-blue-400 dark:border-slate-800">
              <span className="text-sm text-slate-500">Publication {String(index + 1).padStart(2, '0')}</span>
              <span className="mt-1 block font-medium">{publication.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
