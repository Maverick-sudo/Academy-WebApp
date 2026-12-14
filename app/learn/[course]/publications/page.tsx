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
      <Link href={`/learn/${course}`} className="text-sm text-[var(--primary)] hover:text-[var(--primary-hover)]">
        ← {meta.title}
      </Link>
      {meta.hierarchy && (
        <p className="text-sm text-[var(--muted-foreground)]">
          {meta.hierarchy.domain} / {meta.hierarchy.subdomain} / {meta.hierarchy.pathway}
        </p>
      )}
      <h1 className="font-editorial text-3xl font-semibold text-[var(--foreground)]">Source publications</h1>
      <p className="text-[var(--muted-foreground)]">
        These publications accompany the curated course notes. Some illustrations remain placeholders;
        source evidence labels and unresolved corrections should be read in context.
      </p>
      <ol className="space-y-3">
        {meta.publications.map((publication, index) => (
          <li key={publication.slug}>
            <Link href={`/learn/${course}/publications/${publication.slug}`} className="block rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors">
              <span className="text-sm text-[var(--muted-foreground)]">Publication {String(index + 1).padStart(2, '0')}</span>
              <span className="mt-1 block font-medium text-[var(--foreground)]">{publication.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
