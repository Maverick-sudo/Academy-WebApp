import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, ArrowRight, Clock, ShieldCheck } from 'lucide-react'
import {
  getAllLabGuides,
  getLabGuide,
  getAdjacentLabGuides,
  type LabTrackId,
} from '@/lib/labs'
import { remarkPlugins, rehypePlugins } from '@/lib/markdown-plugins'
import CodeBlock from '@/components/CodeBlock'
import ImageZoom from '@/components/ImageZoom'
import LabFilesPanel from '@/components/labs/LabFilesPanel'
import LabCheckpointToggle from '@/components/labs/LabCheckpointToggle'
import BookmarkButton from '@/components/BookmarkButton'
import RecentlyViewedTracker from '@/components/RecentlyViewedTracker'
import PageFeedback from '@/components/PageFeedback'

interface LabDetailPageProps {
  params: Promise<{ track: string; slug: string }>
}

export async function generateStaticParams() {
  return getAllLabGuides().map((guide) => ({
    track: guide.track,
    slug: guide.slug,
  }))
}

export async function generateMetadata({ params }: LabDetailPageProps): Promise<Metadata> {
  const { track, slug } = await params
  const guide = getLabGuide(track, slug)
  if (!guide) return { title: 'Lab not found' }

  return {
    title: `${guide.title} · ${guide.trackLabel}`,
    description: guide.description || `Hands-on Azure lab guide: ${guide.title}`,
  }
}

export default async function LabDetailPage({ params }: LabDetailPageProps) {
  const { track, slug } = await params
  const guide = getLabGuide(track, slug)
  if (!guide) notFound()

  const { prev, next } = getAdjacentLabGuides(guide.track as LabTrackId, guide.slug)
  const subject = guide.track === 'az-104' ? 'cloud' : 'networking'

  return (
    <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <RecentlyViewedTracker
        href={guide.href}
        title={guide.title}
        kind="project"
        subject={subject}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          href={`/labs#${guide.track}`}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to {guide.trackLabel}
        </Link>
        <div className="flex items-center gap-2">
          <LabCheckpointToggle id={`lab:${guide.track}/${guide.slug}`} title={guide.title} />
          <BookmarkButton href={guide.href} title={guide.title} kind="project" subject={subject} />
        </div>
      </div>

      <header className="pb-6 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)] mb-3">
          <span className="rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] px-2.5 py-0.5 font-medium">
            {guide.trackLabel}
          </span>
          <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5">
            {guide.difficulty}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {guide.estimatedTime}
          </span>
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-[var(--foreground)]">
          {guide.title}
        </h1>
        {guide.module && (
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            Module: {guide.module}
          </p>
        )}
      </header>

      {guide.files.length > 0 && <LabFilesPanel files={guide.files} />}

      <div className="prose prose-base sm:prose-lg dark:prose-invert mt-8 max-w-[72ch] leading-relaxed">
        <ReactMarkdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
          components={{
            h1: () => null,
            pre({ children }) {
              return <CodeBlock>{children}</CodeBlock>
            },
            table({ children, ...props }) {
              return (
                <div className="my-6 overflow-x-auto rounded-lg border border-[var(--border)]">
                  <table className="my-0" {...props}>
                    {children}
                  </table>
                </div>
              )
            },
            img({ src, alt }) {
              if (!src || typeof src !== 'string') return null
              return (
                <span className="block my-6 rounded-xl border border-[var(--border)] bg-[var(--card)] p-2">
                  <ImageZoom src={src} alt={alt || 'Lab architecture diagram'} />
                </span>
              )
            },
          }}
        >
          {guide.content}
        </ReactMarkdown>
      </div>

      {guide.attribution && (
        <aside className="mt-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted-foreground)] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <p>{guide.attribution}</p>
        </aside>
      )}

      <div className="mt-8">
        <PageFeedback pageTitle={guide.title} pagePath={guide.href} />
      </div>

      <nav
        aria-label="Adjacent labs"
        className="mt-8 pt-6 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {prev ? (
          <Link
            href={prev.href}
            className="group rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
          >
            <div className="text-xs text-[var(--muted-foreground)] inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous lab
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)]">
              {prev.title}
            </div>
          </Link>
        ) : (
          <div />
        )}
        {next && (
          <Link
            href={next.href}
            className="group rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 text-right hover:border-[var(--primary)] transition-colors"
          >
            <div className="text-xs text-[var(--muted-foreground)] inline-flex items-center justify-end gap-1">
              Next lab
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)]">
              {next.title}
            </div>
          </Link>
        )}
      </nav>
    </article>
  )
}
