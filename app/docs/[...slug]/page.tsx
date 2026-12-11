import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import path from 'path'
import { getDocBySlug, getDocsInDirectory, getAdjacentDocs, getGitHubUrl, getAllStaticPaths } from '@/lib/content'
import { Suspense } from 'react'
import { remarkPlugins, rehypePlugins } from '@/lib/markdown-plugins'
import TocContainer from '@/components/Toc/TocContainer'
import { extractHeadings } from '@/lib/toc/extractHeadings'
import Breadcrumb from '@/components/Breadcrumb'
import PrevNextNav from '@/components/PrevNextNav'
import EditOnGitHub from '@/components/EditOnGitHub'
import BookmarkButton from '@/components/BookmarkButton'
import RecentlyViewedTracker from '@/components/RecentlyViewedTracker'
import PageFeedback from '@/components/PageFeedback'
import Link from 'next/link'
import {
  deriveDocTitle,
  estimateReadingMinutes,
  formatDisplayTitle,
  stripMarkdownToPlainText,
} from '@/lib/title'
import { getRelatedEntries, inferSubject, SUBJECT_LABELS } from '@/lib/catalog'
import Mermaid from '@/components/Mermaid'
import { Clock, Link2, MessageSquareWarning } from 'lucide-react'
import { MarkdownErrorBoundary } from '@/components/MarkdownErrorBoundary'
import ReactMarkdown from 'react-markdown'
import CodeBlock from '@/components/CodeBlock'

interface DocPageProps {
  params: Promise<{
    slug: string[]
  }>
}

function normalizeSlugParams(rawSlug: string[]): string[] {
  const decodeSegment = (segment: string) => {
    try {
      return decodeURIComponent(segment)
    } catch {
      return segment
    }
  }
  const normalized = rawSlug.map((segment) => decodeSegment(segment).replace(/\.mdx?$/i, ''))
  const repoSegment = normalized[0]?.toLowerCase()
  if (repoSegment === 'ccna-labs') normalized[0] = 'CCNA-Labs'
  if (repoSegment === 'python-projects') normalized[0] = 'Python-Projects'
  return normalized
}

export async function generateMetadata({ params }: DocPageProps): Promise<Metadata> {
  const resolvedParams = await params
  const normalizedSlug = normalizeSlugParams(resolvedParams.slug)
  const doc = getDocBySlug(normalizedSlug)

  if (!doc) {
    const docsInDir = getDocsInDirectory(normalizedSlug)
    if (docsInDir.length > 0) {
      const dirTitle = formatDisplayTitle(normalizedSlug[normalizedSlug.length - 1] || 'Documentation')
      return {
        title: dirTitle,
        description: `Browse ${dirTitle} documentation and guides on Academy.`,
      }
    }
    return { title: 'Documentation' }
  }

  const fallback = normalizedSlug[normalizedSlug.length - 1] || 'Documentation'
  const displayTitle = deriveDocTitle(doc.meta.title, doc.content, fallback)
  const plain = stripMarkdownToPlainText(doc.content)
  const description =
    (typeof doc.meta.description === 'string' && doc.meta.description.trim()) ||
    (plain ? plain.slice(0, 160) : `Technical documentation for ${displayTitle}.`)

  return {
    title: displayTitle,
    description,
    openGraph: {
      type: 'article',
      title: displayTitle,
      description,
    },
  }
}

export default async function DocPage({ params }: DocPageProps) {
  const resolvedParams = await params
  const normalizedSlug = normalizeSlugParams(resolvedParams.slug)
  const repoRoot = normalizedSlug[0] ? String(normalizedSlug[0]).toLowerCase() : ''
  const isAutomation = repoRoot === 'automation'
  const isCcnaLabs = repoRoot === 'ccna-labs' || repoRoot === 'ccna-lab'
  const isCcnaIndex = isCcnaLabs && normalizedSlug.length === 1
  const automationRepoUrl = 'https://github.com/Maverick-sudo/Automation'
  const ccnaDownloadUrl = 'https://github.com/Maverick-sudo/network-engineering'
  const ccnaDownloadText = 'Download .pkt files'
  const lastSegment = normalizedSlug[normalizedSlug.length - 1]
  if (lastSegment && /^readme$/i.test(lastSegment)) {
    const redirectSlug = normalizedSlug.slice(0, -1)
    redirect(`/docs/${redirectSlug.join('/')}`)
  }
  const doc = getDocBySlug(normalizedSlug)
  
  // If not a file, check if it's a directory and show index
  if (!doc) {
    const docsInDir = getDocsInDirectory(normalizedSlug)
    
    if (docsInDir.length > 0) {
      // Render directory index
      return (
        <div className="w-full">
          <div className="w-full max-w-none lg:max-w-4xl py-8 lg:py-12">
            <Breadcrumb slug={normalizedSlug} />
              <h1 className="text-3xl md:text-4xl font-bold mb-8 break-words">
                {formatDisplayTitle(normalizedSlug[normalizedSlug.length - 1])}
            </h1>
            
            <div className="grid gap-4">
              {docsInDir.map(doc => (
                <div
                  key={doc.slug.join('/')}
                  className="block p-6 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="text-xl font-semibold mb-2 text-slate-900 dark:text-slate-100">
                      {formatDisplayTitle(doc.meta.title || doc.slug[doc.slug.length - 1])}
                    </h2>
                    <Link
                      href={`/docs/${doc.slug.join('/')}`}
                      aria-label={`Open ${formatDisplayTitle(doc.meta.title || doc.slug[doc.slug.length - 1])}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:border-blue-500 dark:text-slate-400 dark:hover:text-blue-400"
                    >
                      <Link2 className="h-4 w-4" />
                    </Link>
                  </div>
                  {doc.meta.description && (
                    <p className="text-slate-600 dark:text-slate-400">
                      {doc.meta.description}
                    </p>
                  )}
                  {doc.meta.status && (
                    <span className={`inline-block mt-2 px-2 py-1 text-xs rounded ${
                      doc.meta.status === 'draft' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400' :
                      doc.meta.status === 'updated' ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400' :
                      'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400'
                    }`}>
                      {doc.meta.status}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {isAutomation && (
              <div className="mt-8 not-prose">
                <a
                  href={automationRepoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 text-sm font-medium"
                >
                  View configuration files on GitHub
                </a>
              </div>
            )}
            {isCcnaIndex && (
              <div className="mt-8 not-prose">
                <a
                  href={ccnaDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 text-sm font-medium"
                >
                  {ccnaDownloadText}
                </a>
              </div>
            )}
          </div>
        </div>
      )
    }
    
    notFound()
  }

  const fallbackName = normalizedSlug[normalizedSlug.length - 1] || 'Documentation'
  const displayTitle = deriveDocTitle(doc.meta.title, doc.content, fallbackName)
  const readingMinutes = estimateReadingMinutes(doc.content)
  const subject = inferSubject(`${normalizedSlug.join('/')} ${displayTitle}`)
  const adjacentDocs = getAdjacentDocs(normalizedSlug)
  const githubUrl = getGitHubUrl(normalizedSlug)
  const relatedEntries = await getRelatedEntries(`/docs/${normalizedSlug.join('/')}`, subject, 3)
  const feedbackUrl = `https://github.com/Maverick-sudo/Academy-WebApp/issues/new?title=${encodeURIComponent(`Docs feedback: ${displayTitle}`)}&body=${encodeURIComponent(`Page: /docs/${normalizedSlug.join('/')}\n\nWhat was unclear or incorrect?\n`)}`

  // Extract TOC headings server-side
  const tocHeadings = extractHeadings(doc.content)

  // If the markdown content starts with a top-level H1 and we already have a
  // `meta.title`, strip the leading H1 from the markdown so we don't render
  // duplicate titles. This is a conservative, local fix — more advanced
  // parsing can be added later if needed.
  const contentToRender = doc.meta.title
    ? doc.content.replace(/^\s*#\s.*(\r?\n)*/i, '')
    : doc.content

  const extractText = (node: unknown): string => {
    if (typeof node === 'string') {
      return node
    }
    if (Array.isArray(node)) {
      return node.map(extractText).join('')
    }
    if (node && typeof node === 'object' && 'props' in node) {
      const props = (node as { props?: { children?: unknown } }).props
      return extractText(props?.children)
    }
    return ''
  }

  return (
    <div className="w-full">
      <div className="w-full">
        <div className="flex gap-6 py-8 lg:py-12">
          {/* Main Content */}
          <div className="flex-1 min-w-0 max-w-none lg:max-w-4xl">
            <Breadcrumb slug={normalizedSlug} />
            
            <article className="prose prose-sm sm:prose lg:prose-lg prose-slate dark:prose-invert max-w-[75ch] mx-auto prose-headings:scroll-mt-24 prose-img:rounded-lg prose-p:leading-relaxed prose-li:my-1 prose-code:before:content-none prose-code:after:content-none leading-relaxed">
              <Suspense fallback={
                <div className="not-prose mb-8 animate-pulse">
                  <div className="h-12 bg-slate-200 dark:bg-slate-800 rounded w-3/4 mb-4" />
                  <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-full mb-2" />
                  <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                </div>
              }>
                <div className="not-prose mb-8 pb-6 border-b border-[var(--border)]">
                  <RecentlyViewedTracker
                    href={`/docs/${normalizedSlug.join('/')}`}
                    title={displayTitle}
                    kind={repoRoot === 'study-notes' ? 'doc' : 'project'}
                    subject={subject}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                      <span className="rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] px-2.5 py-0.5 font-medium">
                        {SUBJECT_LABELS[subject]}
                      </span>
                      {doc.meta.difficulty && (
                        <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5">
                          {String(doc.meta.difficulty)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {readingMinutes} min read
                      </span>
                      {doc.meta.status && (
                        <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 uppercase tracking-wide text-[10px] font-semibold">
                          {doc.meta.status}
                        </span>
                      )}
                    </div>
                    <BookmarkButton
                      href={`/docs/${normalizedSlug.join('/')}`}
                      title={displayTitle}
                      kind={repoRoot === 'study-notes' ? 'doc' : 'project'}
                      subject={subject}
                    />
                  </div>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight break-words text-[var(--foreground)]">
                    {displayTitle}
                  </h1>
                  {doc.meta.description && (
                    <p className="mt-3 text-lg text-[var(--muted-foreground)] leading-relaxed">
                      {doc.meta.description}
                    </p>
                  )}
                </div>
              </Suspense>
          <Suspense fallback={
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-11/12" />
              <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-10/12" />
            </div>
          }>
          <MarkdownErrorBoundary>
          <ReactMarkdown
            remarkPlugins={remarkPlugins}
            rehypePlugins={rehypePlugins}
            components={{
              h1: () => null,
              img: () => null,
              pre({ children }) {
                return <CodeBlock>{children}</CodeBlock>
              },
              a({ href, children, ...props }) {
                const label = extractText(children) || 'Open link'
                const textNode = (
                  <span className="text-slate-800 dark:text-slate-200">{children}</span>
                )

                if (!href) {
                  return textNode
                }

                const iconClassName = "ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:border-blue-500 dark:text-slate-400 dark:hover:text-blue-400"

                // Handle anchor links (same page navigation)
                if (href.startsWith('#')) {
                  return (
                    <span className="inline-flex items-center">
                      {textNode}
                      <a href={href} aria-label={label} className={iconClassName} {...props}>
                        <Link2 className="h-3.5 w-3.5" />
                      </a>
                    </span>
                  )
                }

                // Handle external links
                if (href.startsWith('http://') || href.startsWith('https://')) {
                  return (
                    <span className="inline-flex items-center">
                      {textNode}
                      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={iconClassName} {...props}>
                        <Link2 className="h-3.5 w-3.5" />
                      </a>
                    </span>
                  )
                }

                const stripMarkdownExtension = (value: string) => {
                  const [pathPart, hashPart] = value.split('#')
                  const cleanedPath = pathPart.replace(/\.mdx?$/i, '')
                  return hashPart ? `${cleanedPath}#${hashPart}` : cleanedPath
                }

                const resolveInternalHref = (value: string) => {
                  const cleaned = stripMarkdownExtension(value)
                  const [pathPart, hashPart] = cleaned.split('#')
                  const isAbsolute = pathPart.startsWith('/')
                  const repoPrefixPattern = /^\/(study-notes|automation|Python-Projects|CCNA-Labs|ccna-labs|python-projects)\b/

                  let resolvedPath = pathPart

                  if (isAbsolute) {
                    if (!resolvedPath.startsWith('/docs') && repoPrefixPattern.test(resolvedPath)) {
                      resolvedPath = `/docs${resolvedPath}`
                    }
                    resolvedPath = resolvedPath
                      .replace(/^\/docs\/ccna-labs\b/, '/docs/CCNA-Labs')
                      .replace(/^\/docs\/python-projects\b/, '/docs/Python-Projects')
                  } else {
                    const basePath = `/docs/${normalizedSlug.join('/')}`
                    resolvedPath = path.posix.normalize(path.posix.join(basePath, resolvedPath))
                    if (!resolvedPath.startsWith('/')) {
                      resolvedPath = `/${resolvedPath}`
                    }
                  }

                  resolvedPath = resolvedPath.replace(/\/+/g, '/')
                  return hashPart ? `${resolvedPath}#${hashPart}` : resolvedPath
                }

                const cleanHref = resolveInternalHref(href)

                // Never emit links to hidden/archived paths (e.g. .archive)
                if (cleanHref.includes('/.archive')) {
                  return textNode
                }

                return (
                  <span className="inline-flex items-center">
                    {textNode}
                    <Link href={cleanHref} aria-label={label} className={iconClassName} {...props}>
                      <Link2 className="h-3.5 w-3.5" />
                    </Link>
                  </span>
                )
              },
              code({ className, children, ...props }) {
                const languageMatch = className?.match(/language-([\w-]+)/)
                const language = languageMatch?.[1]
                const text = extractText(children).trim()

                // If explicitly marked as mermaid, render with Mermaid.
                // Also, treat indented or missing className blocks as mermaid
                // when the code starts with a known mermaid keyword.
                const looksLikeMermaid = /^(?:%%\{|(?:graph|flowchart|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|journey|gantt|pie|gitGraph|mindmap|timeline|sankey|quadrantChart|xychart-beta|requirementDiagram|C4Context|C4Container|C4Component|C4Dynamic|architecture)\b)/i.test(text)

                if (language === 'mermaid' || (!language && looksLikeMermaid)) {
                  return <Mermaid code={text} />
                }

                return (
                  <code className={className} {...props}>
                    {children}
                  </code>
                )
              },
            }}
          >
              {contentToRender}
          </ReactMarkdown>
          </MarkdownErrorBoundary>
          </Suspense>
        </article>
        
        {isAutomation && (
          <div className="mt-6 not-prose">
            <a
              href={automationRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 text-sm font-medium"
            >
              View configuration files on GitHub
            </a>
          </div>
        )}
        <div className="mt-8">
          <PageFeedback
            pageTitle={displayTitle}
            pagePath={`/docs/${normalizedSlug.join('/')}`}
          />
        </div>

        <div className="mt-6 pt-6 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
          <EditOnGitHub githubUrl={githubUrl} />
          <a
            href={feedbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
          >
            <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
            Report an issue on this page
          </a>
        </div>

        {relatedEntries.length > 0 && (
          <section className="mt-10 pt-8 border-t border-[var(--border)]">
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">
              Related across Academy
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedEntries.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--primary)] transition-colors"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                    {item.kind}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--foreground)] line-clamp-2">
                    {item.title}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <PrevNextNav prev={adjacentDocs.prev} next={adjacentDocs.next} />
      </div>
      
      {/* Table of Contents - Hidden on mobile/tablet */}
      <Suspense fallback={
        <div className="hidden xl:block w-64 flex-shrink-0">
          <div className="sticky top-4 animate-pulse">
            <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-32 mb-4" />
            <div className="space-y-2">
              {['w-3/5', 'w-2/3', 'w-4/5', 'w-3/5', 'w-2/3', 'w-4/5'].map((widthClass, i) => (
                <div key={i} className={`h-4 ${widthClass} bg-slate-200 dark:bg-slate-800 rounded`} />
              ))}
            </div>
          </div>
        </div>
      }>
        <TocContainer headings={tocHeadings} />
      </Suspense>
    </div>
  </div>
</div>
  )
}

export async function generateStaticParams() {
  const paths = getAllStaticPaths()
  
  return paths.map(slug => ({
    slug
  }))
}

export const dynamicParams = true // Allow dynamic routes not in generateStaticParams
export const revalidate = 3600 // ISR: Revalidate every hour (3600 seconds)
