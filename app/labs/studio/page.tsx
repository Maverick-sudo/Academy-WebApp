import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'
import NetworkTopologySim from '@/components/labs/NetworkTopologySim'
import LiveSandboxTerminal from '@/components/labs/LiveSandboxTerminal'
import CcnaScenarioWorkbench from '@/components/labs/CcnaScenarioWorkbench'

export const metadata: Metadata = {
  title: 'Interactive Lab Studio',
  description:
    'Hands-on interactive network topology simulator, live disposable Linux sandbox terminal, and guided troubleshooting checkpoints.',
}

export default function LabStudioPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/labs"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Lab Catalogue
        </Link>
        <Link
          href="/learn/networking-protocols"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--primary)] hover:underline"
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          Read Networking Protocols Path
        </Link>
      </div>

      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--primary)]">
          Interactive Lab Studio · Browser &amp; Live Sandboxes
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[var(--foreground)]">
          Network Topology &amp; Terminal Studio
        </h1>
        <p className="text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
          Configure devices, inject routing faults, observe TCP three-way handshakes, and run diagnostic CLI commands directly in the browser.
        </p>
      </header>

      <NetworkTopologySim />

      <div className="space-y-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[var(--foreground)]">
            Disposable Linux Sandbox &amp; Terminal
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Practice Linux networking and diagnostic commands in a live isolated container sandbox, with automatic fallback to the local browser terminal prototype when offline.
          </p>
        </div>
        <LiveSandboxTerminal />
      </div>

      <CcnaScenarioWorkbench />
    </div>
  )
}
