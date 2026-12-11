import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Terminal,
  Shield,
  Network,
  Activity,
  ArrowRight,
  Clock,
  CheckCircle2,
  Layers,
} from 'lucide-react'
import { LAB_CATALOG, type LabCatalogueItem } from '@/lib/catalog'

export const metadata: Metadata = {
  title: 'Labs',
  description:
    'Interactive lab catalogue: downloadable Packet Tracer topologies, Ansible OSPF labs, and the staged roadmap for browser-based Linux, security, and network environments.',
}

function CategoryIcon({ category }: { category: LabCatalogueItem['category'] }) {
  switch (category) {
    case 'Linux & Server':
      return <Terminal className="w-5 h-5" aria-hidden="true" />
    case 'Cybersecurity':
      return <Shield className="w-5 h-5" aria-hidden="true" />
    case 'Network Simulation':
      return <Network className="w-5 h-5" aria-hidden="true" />
    case 'Packet & Protocol':
      return <Activity className="w-5 h-5" aria-hidden="true" />
  }
}

function StatusBadge({ status }: { status: LabCatalogueItem['status'] }) {
  if (status === 'Available (Download)') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium">
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
        Available
      </span>
    )
  }
  if (status === 'Prototype') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 text-xs font-medium">
        Prototype
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] px-2.5 py-0.5 text-xs font-medium">
      Planned · Stage 4
    </span>
  )
}

const EXECUTION_STAGES = [
  { stage: '01', name: 'Interactive Diagrams', detail: 'Topology walkthroughs and clickable SVG/Mermaid diagrams' },
  { stage: '02', name: 'Browser Terminal', detail: 'Web terminal attached to a controlled sandbox backend' },
  { stage: '03', name: 'Disposable Server Labs', detail: 'Ephemeral isolated containers and VMs with resource caps' },
  { stage: '04', name: 'Network Topologies', detail: 'Containerlab multi-node routing, switching, and packet capture' },
]

export default function LabsPage() {
  return (
    <div className="w-full">
      {/* Instrument-style Lab Header */}
      <section data-surface="instrument" className="border-b border-[var(--border)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-18">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Academy Labs · Environment Catalogue</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-100">
              Hands-on technical labs
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              Practical environments spanning Linux administration, cybersecurity, network topologies, and packet inspection. Try the interactive Stage 3 Network Topology &amp; Terminal Studio right now, or download Packet Tracer and Ansible labs.
            </p>
            <div className="pt-2">
              <Link
                href="/labs/studio"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                Launch Interactive Lab Studio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {EXECUTION_STAGES.map((item) => (
              <div
                key={item.stage}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <div className="text-xs font-mono text-emerald-400">STAGE {item.stage}</div>
                <div className="mt-1 text-sm font-semibold text-slate-100">{item.name}</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lab Catalogue Grid */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {LAB_CATALOG.map((lab) => (
            <div
              key={lab.id}
              id={lab.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--primary)]">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)]">
                      <CategoryIcon category={lab.category} />
                    </span>
                    <span>{lab.category}</span>
                  </div>
                  <StatusBadge status={lab.status} />
                </div>

                <h2 className="text-xl font-semibold text-[var(--foreground)]">{lab.title}</h2>
                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {lab.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)]">
                  <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5">
                    {lab.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {lab.estimatedTime}
                  </span>
                </div>

                <div className="mt-4 pt-4 border-t border-[var(--border)]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
                    Requirements
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
                    {lab.requirements.map((req) => (
                      <li key={req}>• {req}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between">
                {lab.href ? (
                  <Link
                    href={lab.href}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
                  >
                    Open lab guide &amp; files
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                ) : lab.status === 'Prototype' ? (
                  <Link
                    href="/labs/studio"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Launch interactive prototype
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="text-xs text-[var(--muted-foreground)]">
                    Browser runtime scheduled for Stage 4
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
