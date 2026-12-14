import Link from 'next/link'
import { ArrowRight, Clock, FolderDown, Network, Cpu } from 'lucide-react'
import { CCNA_LAB_MODULES } from '@/lib/ccna-labs'

function DifficultyBadge({ difficulty }: { difficulty: 'Beginner' | 'Intermediate' | 'Advanced' }) {
  const tone =
    difficulty === 'Beginner'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : difficulty === 'Intermediate'
        ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30'
        : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'

  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {difficulty}
    </span>
  )
}

export default function CcnaProtocolLabs() {
  return (
    <section id="ccna-protocol-labs" aria-labelledby="heading-ccna-protocol-labs">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b border-[var(--border)]">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--primary)] mb-1">
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CCNA 200-301 · Interactive Protocol Labs</span>
          </div>
          <h2
            id="heading-ccna-protocol-labs"
            className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--foreground)]"
          >
            CCNA Protocol-Split Studio Modules
          </h2>
          <p className="mt-1.5 text-sm text-[var(--muted-foreground)] max-w-3xl">
            Six focused browser-based CCNA labs covering switching, spanning tree, inter-VLAN HSRP, multi-area OSPFv2, NAT/PAT, and ACL hardening—each with topology maps, fault injection, and IOS verification checkpoints.
          </p>
        </div>

        <Link
          href="/docs/CCNA-Labs/Packet-Tracer"
          className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
        >
          <FolderDown className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
          Download Packet Tracer Archive
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CCNA_LAB_MODULES.map((mod) => (
          <div
            key={mod.id}
            className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--primary)] transition-colors"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-mono font-medium text-[var(--primary)]">
                  {mod.protocolTag}
                </span>
                <DifficultyBadge difficulty={mod.difficulty} />
              </div>

              <h3 className="text-base font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                {mod.title}
              </h3>

              <p className="mt-2 text-xs text-[var(--muted-foreground)] leading-relaxed line-clamp-3">
                {mod.summary}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)]">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                  {mod.topologyNodes.length} nodes
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {mod.estimatedTime}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">
                {mod.faultScenarios.length} fault scenarios
              </span>
              <Link
                href={mod.href}
                className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
              >
                Launch in Studio
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
