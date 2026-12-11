import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Clock, Calendar, User } from 'lucide-react'
import { getPublications, getPublicationBySlug, getRelatedEntries, SUBJECT_LABELS } from '@/lib/catalog'
import { remarkPlugins, rehypePlugins } from '@/lib/markdown-plugins'
import CodeBlock from '@/components/CodeBlock'

interface PublicationPageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  return getPublications().map((pub) => ({ slug: pub.slug }))
}

export async function generateMetadata({ params }: PublicationPageProps): Promise<Metadata> {
  const { slug } = await params
  const pub = getPublicationBySlug(slug)
  if (!pub) return { title: 'Publication not found' }
  return {
    title: pub.title,
    description: pub.description,
    openGraph: {
      type: 'article',
      title: pub.title,
      description: pub.description,
    },
  }
}

export default async function PublicationDetailPage({ params }: PublicationPageProps) {
  const { slug } = await params
  const pub = getPublicationBySlug(slug)
  if (!pub) notFound()

  const related = await getRelatedEntries(`/publications/${slug}`, pub.subject, 3)

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <Link
        href="/publications"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors mb-8"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Publications
      </Link>

      <header className="pb-8 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--primary)]">
          <span>{SUBJECT_LABELS[pub.subject]}</span>
          {pub.series && <span>· {pub.series}</span>}
        </div>
        <h1 className="mt-3 font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight text-[var(--foreground)]">
          {pub.title}
        </h1>
        {pub.description && (
          <p className="mt-4 text-lg text-[var(--muted-foreground)] leading-relaxed">
            {pub.description}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-[var(--muted-foreground)]">
          <span className="inline-flex items-center gap-1.5">
            <User className="w-4 h-4" aria-hidden="true" />
            {pub.author}
          </span>
          {pub.date && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" aria-hidden="true" />
              {pub.date}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4" aria-hidden="true" />
            {pub.readingMinutes} min read
          </span>
        </div>
      </header>

      <div className="prose prose-lg dark:prose-invert mt-10 max-w-[70ch] leading-relaxed">
        <ReactMarkdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
          components={{
            h1: () => null,
            pre({ children }) {
              return <CodeBlock>{children}</CodeBlock>
            },
          }}
        >
          {pub.content}
        </ReactMarkdown>
      </div>

      {related.length > 0 && (
        <section className="mt-16 pt-8 border-t border-[var(--border)]">
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">
            Related in Academy
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {related.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
              >
                <div className="text-xs uppercase tracking-wider text-[var(--primary)] font-medium">
                  {item.kind}
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                  {item.title}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
