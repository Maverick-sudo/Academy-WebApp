import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'
import NetworkTopologySim from '@/components/labs/NetworkTopologySim'
import LiveSandboxTerminal from '@/components/labs/LiveSandboxTerminal'
import InteractiveExercise from '@/components/learn/InteractiveExercise'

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
          Stage 4A/4B · Interactive Learning Studio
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

      <InteractiveExercise
        id="studio-tcp-ospf-checkpoint"
        title="Guided Troubleshooting: Verify Gateway & TCP Handshake"
        objective="Practice diagnosing an L3 misconfiguration and confirming end-to-end TCP reachability."
        steps={[
          {
            instruction: 'In the Topology Simulator above, click "Inject fault → Bad Gateway" and run Ping (PC1 → PC2).',
            expectedOutput: 'ARP Timeout: No ARP reply for configured gateway 192.168.10.254.',
            troubleshooting: 'Check Router1 Gi0/0 IP address by clicking the Router1 node in the diagram.',
          },
          {
            instruction: 'Select PC1, correct the Default Gateway back to Router1 Gi0/0 (192.168.10.1), and click "Trace TCP Handshake".',
            expectedOutput: 'TCP [SYN] → TCP [SYN, ACK] → TCP [ACK] — Connection ESTABLISHED.',
          },
          {
            instruction: 'In the Browser Terminal Prototype, inspect OSPF adjacencies on Router1.',
            command: 'show ip ospf neighbor',
            expectedOutput: 'Neighbor ID 10.0.0.2 (FULL/DR) and 10.0.0.3 (FULL/BDR).',
          },
        ]}
        verificationPrompt="What is the Router1 Gi0/0 IPv4 address used as PC1's default gateway?"
        expectedAnswer="192.168.10.1"
      />
    </div>
  )
}
