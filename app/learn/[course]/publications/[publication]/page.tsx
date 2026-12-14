import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { mdxComponents } from '@/components/learn/mdx-components'
import ImageZoom from '@/components/ImageZoom'
import { getCourseMeta, getCourseSlugs, getPublicationContent } from '@/lib/learn'

interface PublicationPageProps {
  params: Promise<{ course: string; publication: string }>
}

export async function generateStaticParams() {
  const params: Array<{ course: string; publication: string }> = []
  for (const course of getCourseSlugs()) {
    const meta = await getCourseMeta(course)
    for (const publication of meta?.publications ?? []) {
      params.push({ course, publication: publication.slug })
    }
  }
  return params
}

export async function generateMetadata({ params }: PublicationPageProps): Promise<Metadata> {
  const { course, publication } = await params
  const source = await getPublicationContent(course, publication)
  if (!source) return { title: 'Publication not found | Learn' }
  return {
    title: `${source.title} | Learn`,
    alternates: { canonical: `/learn/${course}/publications/${publication}` },
  }
}

export default async function PublicationPage({ params }: PublicationPageProps) {
  const { course, publication } = await params
  const source = await getPublicationContent(course, publication)
  if (!source) notFound()

  return (
    <article className="space-y-6">
      <nav className="flex flex-wrap gap-4 text-sm">
        <Link href={`/learn/${course}/publications`} className="text-[var(--primary)] hover:text-[var(--primary-hover)]">
          ← Source publications
        </Link>
        <Link href={`/learn/${course}/${source.relatedChapter}`} className="text-[var(--primary)] hover:text-[var(--primary-hover)]">
          Related curated lesson →
        </Link>
      </nav>
      <p className="text-sm text-[var(--muted-foreground)]">
        Source publication. Illustration placeholders and evidence labels are preserved as supplied.
      </p>
      <div className="prose prose-lg max-w-none break-words leading-relaxed dark:prose-invert">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            pre: mdxComponents.pre,
            img({ src, alt }) {
              if (!src || typeof src !== 'string') return null
              const resolvedSrc =
                src.startsWith('http://') || src.startsWith('https://') || (src.startsWith('/') && !src.startsWith('//'))
                  ? src
                  : `/${course}/images/${src.replace(/^\.\//, '')}`
              return (
                <span className="block my-6 rounded-xl border border-[var(--border)] bg-[var(--card)] p-2">
                  <ImageZoom src={resolvedSrc} alt={alt || 'Publication figure'} />
                </span>
              )
            },
          }}
        >
          {source.content}
        </ReactMarkdown>
      </div>
    </article>
  )
}
