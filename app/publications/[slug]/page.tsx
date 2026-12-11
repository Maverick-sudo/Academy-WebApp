import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Clock, Calendar, User, Layers } from 'lucide-react'
import { getPublications, getPublicationBySlug, getRelatedEntries, SUBJECT_LABELS } from '@/lib/catalog'
import { remarkPlugins, rehypePlugins } from '@/lib/markdown-plugins'
import CodeBlock from '@/components/CodeBlock'
import ImageZoom from '@/components/ImageZoom'
import BookmarkButton from '@/components/BookmarkButton'
import RecentlyViewedTracker from '@/components/RecentlyViewedTracker'
import LabFilesPanel from '@/components/labs/LabFilesPanel'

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

  const href = `/publications/${slug}`
  const related = await getRelatedEntries(href, pub.subject, 3)
  const seriesItems = pub.series
    ? getPublications()
        .filter((item) => item.series === pub.series)
        .reverse()
    : []

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <RecentlyViewedTracker href={href} title={pub.title} kind="publication" subject={pub.subject} />

      <div className="flex items-center justify-between gap-4 mb-8">
        <Link
          href="/publications"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Publications
        </Link>
        <BookmarkButton href={href} title={pub.title} kind="publication" subject={pub.subject} />
      </div>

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

      {pub.attachments && pub.attachments.length > 0 && (
        <LabFilesPanel
          title="Downloadable Templates & Resources"
          files={pub.attachments}
        />
      )}

      {seriesItems.length > 1 && (
        <aside
          aria-label={`Series: ${pub.series}`}
          className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--primary)] mb-3">
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>Series · {pub.series}</span>
          </div>
          <ol className="space-y-1.5 text-sm">
            {seriesItems.map((item, idx) => (
              <li key={item.slug}>
                {item.slug === pub.slug ? (
                  <span className="font-semibold text-[var(--foreground)]">
                    {idx + 1}. {item.title} (reading now)
                  </span>
                ) : (
                  <Link
                    href={`/publications/${item.slug}`}
                    className="text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
                  >
                    {idx + 1}. {item.title}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </aside>
      )}

      <div className="prose prose-base sm:prose-lg dark:prose-invert mt-10 max-w-[72ch] leading-relaxed">
        <ReactMarkdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
          components={{
            h1: () => null,
            pre({ children }) {
              return <CodeBlock>{children}</CodeBlock>
            },
            img({ src, alt }) {
              if (!src || typeof src !== 'string') return null
              return (
                <span className="block my-6 rounded-xl border border-[var(--border)] bg-white dark:bg-slate-900 p-2">
                  <ImageZoom src={src} alt={alt || 'Publication diagram'} />
                </span>
              )
            },
            table({ children }) {
              return (
                <div className="my-6 overflow-x-auto rounded-lg border border-[var(--border)]">
                  <table className="my-0">{children}</table>
                </div>
              )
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
