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
  FileCode2,
} from 'lucide-react'
import { LAB_CATALOG, type LabCatalogueItem } from '@/lib/catalog'
import { LAB_TRACKS, getLabGuidesByTrack } from '@/lib/labs'
import CcnaProtocolLabs from '@/components/labs/CcnaProtocolLabs'

export const metadata: Metadata = {
  title: 'Labs',
  description:
    'Interactive lab studio, 48 hands-on AZ-104 & AZ-700 Azure labs with ARM/Bicep/PowerShell scripts, CCNA Packet Tracer topologies, and Ansible playbooks.',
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
  if (status === 'Interactive') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium">
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
        Live Sandbox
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

export default function LabsPage() {
  const trackData = LAB_TRACKS.map((track) => ({
    ...track,
    guides: getLabGuidesByTrack(track.id),
  }))

  const totalAzureGuides = trackData.reduce((sum, t) => sum + t.guides.length, 0)

  return (
    <div className="w-full">
      {/* Instrument-style Lab Header */}
      <section data-surface="instrument" className="border-b border-[var(--border)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Academy Labs · Interactive &amp; Guided Environments</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-100">
              Hands-on technical labs
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              Practice with the interactive Network Topology &amp; Terminal Studio, {totalAzureGuides} guided Azure AZ-104 &amp; AZ-700 labs with downloadable ARM/Bicep/PowerShell scripts, plus CCNA Packet Tracer topologies and Ansible playbooks.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/labs/studio"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
              >
                Launch Interactive Lab Studio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              {trackData.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-900/70 text-xs font-medium text-slate-200 hover:border-emerald-400 transition-colors"
                >
                  {t.shortLabel} ({t.guides.length})
                </a>
              ))}
              <a
                href="#ccna-protocol-labs"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-900/70 text-xs font-medium text-slate-200 hover:border-emerald-400 transition-colors"
              >
                CCNA Protocol Labs (6)
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-16">
        {/* Imported Azure Lab Tracks */}
        {trackData.map((track) => (
          <section key={track.id} id={track.id} aria-labelledby={`heading-${track.id}`}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 pb-4 border-b border-[var(--border)]">
              <div>
                <h2
                  id={`heading-${track.id}`}
                  className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]"
                >
                  {track.label}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--muted-foreground)] max-w-3xl">
                  {track.description}
                </p>
              </div>
              <span className="shrink-0 text-xs font-mono text-[var(--muted-foreground)]">
                {track.guides.length} guides · MIT Licensed
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {track.guides.map((guide) => (
                <Link
                  key={guide.slug}
                  href={guide.href}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--primary)] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted-foreground)] mb-2">
                      <span className="font-mono text-[var(--primary)] font-medium">
                        #{String(guide.order).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {guide.estimatedTime}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors line-clamp-2">
                      {guide.title}
                    </h3>
                    {guide.description && (
                      <p className="mt-2 text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                        {guide.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                    {guide.files.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[var(--muted-foreground)]">
                        <FileCode2 className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                        {guide.files.length} {guide.files.length === 1 ? 'script/template' : 'scripts & templates'}
                      </span>
                    ) : (
                      <span className="text-[var(--muted-foreground)]">Guided walkthrough</span>
                    )}
                    <span className="font-medium text-[var(--primary)]">Open →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}

        {/* CCNA Protocol-Split Interactive Labs */}
        <CcnaProtocolLabs />

        {/* Networking, Security & Roadmap Catalogue */}
        <section aria-labelledby="other-labs-heading">
          <div className="mb-6 pb-4 border-b border-[var(--border)]">
            <h2
              id="other-labs-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]"
            >
              Networking, Security &amp; Interactive Labs
            </h2>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Downloadable Packet Tracer topologies, Ansible playbooks, and interactive Stage 4 browser sandbox scenarios.
            </p>
          </div>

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

                  <h3 className="text-xl font-semibold text-[var(--foreground)]">{lab.title}</h3>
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
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between">
                  {lab.href && (lab.scenarioId || lab.href.startsWith('/labs/studio')) ? (
                    <Link
                      href={lab.href}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Launch interactive lab
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  ) : lab.href ? (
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
        </section>
      </div>
    </div>
  )
}
