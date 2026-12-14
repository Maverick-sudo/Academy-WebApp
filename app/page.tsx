import Link from 'next/link'
import {
  ArrowRight,
  BookOpen,
  Newspaper,
  FlaskConical,
  GraduationCap,
  Network,
  Shield,
  Cloud,
  Code2,
  Cpu,
  Database,
  Sparkles,
  Terminal,
  Clock,
} from 'lucide-react'
import HeroSearchTrigger from '@/components/HeroSearchTrigger'
import ContinueReadingStrip from '@/components/ContinueReadingStrip'
import { getCatalog, getCatalogStats, SUBJECT_LABELS, type CatalogSubject } from '@/lib/catalog'
import { getAllCourses } from '@/lib/learn'
import { pluralize } from '@/lib/title'

export const dynamic = 'force-static'
export const revalidate = 3600

const SUBJECT_CARDS: Array<{
  subject: CatalogSubject
  href: string
  description: string
  icon: typeof Network
}> = [
  {
    subject: 'networking',
    href: '/docs/study-notes/networking-ccna-ccnp',
    description: 'CCNA/CCNP fundamentals, OSPF, BGP, VLANs, subnetting, and enterprise design.',
    icon: Network,
  },
  {
    subject: 'security',
    href: '/docs/study-notes/security',
    description: 'Offensive security, OWASP Top 10, Active Directory, and defensive operations.',
    icon: Shield,
  },
  {
    subject: 'cloud',
    href: '/learn/cloud-networking',
    description: 'Azure ExpressRoute, AWS infrastructure, cloud administration, and Ansible automation.',
    icon: Cloud,
  },
  {
    subject: 'ai',
    href: '/learn/ai-llm-foundations',
    description: 'Transformer mechanics, attention, inference systems, and modern LLM foundations.',
    icon: Sparkles,
  },
  {
    subject: 'programming',
    href: '/docs/study-notes/programming-languages',
    description: 'Python, JavaScript, PHP, security tooling, and web engineering essentials.',
    icon: Code2,
  },
  {
    subject: 'architecture',
    href: '/docs/study-notes/low-level-languages',
    description: 'Assembly, C/C++, system architecture, memory, and operating system internals.',
    icon: Cpu,
  },
  {
    subject: 'databases',
    href: '/docs/study-notes/databases',
    description: 'Relational design, SQL query execution, indexing, and data modeling.',
    icon: Database,
  },
]

export default async function HomePage() {
  const [stats, courses, catalog] = await Promise.all([
    getCatalogStats(),
    getAllCourses(),
    getCatalog(),
  ])

  const featuredCourses = [...courses]
    .sort((a, b) => b.chapters.length - a.chapters.length)
    .slice(0, 6)

  const recentDocs = catalog
    .filter((item) => item.kind === 'doc' || item.kind === 'project')
    .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''))
    .slice(0, 6)

  return (
    <div className="w-full">
      {/* Editorial Search-First Hero */}
      <section className="border-b border-[var(--border)] bg-[var(--background)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
              Technical Learning Studio
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight leading-[1.12] text-[var(--foreground)]">
              Read the theory. Follow the path. Practice in the lab.
            </h1>
            <p className="text-lg sm:text-xl text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
              Academy brings structured reference documentation, engineering publications, guided learning paths, and practical labs into one coherent place.
            </p>

            <div className="pt-2">
              <HeroSearchTrigger />
            </div>

            {/* Live Catalog Metrics (no hard-coded vanity numbers) */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-[var(--border)] max-w-2xl">
              <div>
                <dt className="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">Docs</dt>
                <dd className="mt-1 text-2xl font-semibold text-[var(--foreground)]">{stats.docs}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">Learning Paths</dt>
                <dd className="mt-1 text-2xl font-semibold text-[var(--foreground)]">{stats.courses}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">Path Chapters</dt>
                <dd className="mt-1 text-2xl font-semibold text-[var(--foreground)]">{stats.chapters}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">Lab Scenarios</dt>
                <dd className="mt-1 text-2xl font-semibold text-[var(--foreground)]">{stats.labs}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 space-y-20">
        <ContinueReadingStrip />

        {/* Three Connected Pillars */}
        <section aria-labelledby="pillars-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 id="pillars-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
                One learning journey, three connected spaces
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted-foreground)]">
                Move smoothly from reference documentation to long-form tutorials and hands-on experimentation.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Link
              href="/docs/study-notes"
              className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 hover:border-[var(--primary)] transition-colors"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)] mb-4">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                  Knowledge Library
                </h3>
                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  Structured reference notes, protocol breakdowns, Mermaid diagrams, and deep dives across networking, security, and systems.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
                Browse documentation
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </div>
            </Link>

            <Link
              href="/publications"
              className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 hover:border-[var(--primary)] transition-colors"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)] mb-4">
                  <Newspaper className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                  Engineering Publications
                </h3>
                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  Long-form technical articles, practical walkthroughs, architecture investigations, and engineering journals.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
                Read publications
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </div>
            </Link>

            <Link
              href="/labs"
              className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 hover:border-[var(--primary)] transition-colors"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)] mb-4">
                  <FlaskConical className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                  Interactive Labs
                </h3>
                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  Downloadable Packet Tracer topologies and Ansible playbooks today; browser-based Linux, security, and network labs on the roadmap.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
                Explore lab catalogue
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </div>
            </Link>
          </div>
        </section>

        {/* Featured Learning Paths */}
        <section aria-labelledby="paths-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <h2 id="paths-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
                Featured learning paths
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted-foreground)]">
                Ordered curricula with chapter progress tracking and estimated reading times.
              </p>
            </div>
            <Link
              href="/learn"
              className="shrink-0 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
            >
              All {stats.courses} paths
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredCourses.map((course) => (
              <Link
                key={course.slug}
                href={`/learn/${course.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--primary)] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted-foreground)] mb-3">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--primary)]">
                      <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                      {pluralize(course.chapters.length, 'chapter')}
                    </span>
                    {course.meta.difficulty && (
                      <span className="rounded-full border border-[var(--border)] px-2 py-0.5">
                        {course.meta.difficulty}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                    {course.meta.title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                    {course.meta.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                  <span>{course.meta.duration || 'Self-paced'}</span>
                  <span className="font-medium text-[var(--primary)]">Start path →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Explore by Subject */}
        <section aria-labelledby="subjects-heading">
          <div className="mb-8">
            <h2 id="subjects-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
              Explore by subject
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--muted-foreground)]">
              Jump directly into a technical discipline.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SUBJECT_CARDS.map(({ subject, href, description, icon: Icon }) => (
              <Link
                key={subject}
                href={href}
                className="group flex items-start gap-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--primary)] transition-colors"
              >
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] text-[var(--primary)] border border-[var(--border)]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                    {SUBJECT_LABELS[subject]}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recently Updated Documentation */}
        <section aria-labelledby="recent-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <h2 id="recent-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]">
                Recently updated documentation
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted-foreground)]">
                Latest study notes, architecture references, and automation guides.
              </p>
            </div>
            <Link
              href="/docs/study-notes"
              className="shrink-0 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
            >
              All docs
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--card)]">
            {recentDocs.map((doc) => (
              <Link
                key={doc.id}
                href={doc.href}
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 hover:bg-[var(--surface)] transition-colors"
              >
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-medium text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors truncate">
                    {doc.title}
                  </h3>
                  {doc.description && (
                    <p className="mt-0.5 text-xs sm:text-sm text-[var(--muted-foreground)] truncate">
                      {doc.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs text-[var(--muted-foreground)]">
                  <span className="rounded px-2 py-0.5 bg-[var(--surface)] border border-[var(--border)]">
                    {SUBJECT_LABELS[doc.subject]}
                  </span>
                  {doc.readingMinutes && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {doc.readingMinutes} min
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Interactive Labs Coming Soon (Instrument Surface Preview) */}
        <section
          data-surface="instrument"
          aria-labelledby="labs-banner-heading"
          className="rounded-2xl border border-[var(--border)] p-8 lg:p-10"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
                <Terminal className="w-4 h-4" aria-hidden="true" />
                <span>Labs · Execution Environments</span>
              </div>
              <h2 id="labs-banner-heading" className="text-2xl sm:text-3xl font-semibold text-slate-100">
                Practical labs, built for real execution
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Download CCNA Packet Tracer topologies and Ansible OSPF playbooks today, or practice directly in browser-based Linux sandboxes, isolated security targets, and multi-node network simulations.
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href="/labs"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                Explore lab catalogue
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
