'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  Clock,
  Cpu,
  FolderDown,
  Network,
  Terminal,
  Wrench,
} from 'lucide-react'
import InteractiveExercise from '@/components/learn/InteractiveExercise'
import { CCNA_LAB_MODULES, getCcnaLabById } from '@/lib/ccna-labs'

const DEFAULT_STUDIO_STEPS = [
  {
    instruction:
      'In the Topology Simulator above, click "Inject fault → Bad Gateway" and run Ping (PC1 → PC2).',
    expectedOutput: 'ARP Timeout: No ARP reply for configured gateway 192.168.10.254.',
    troubleshooting: 'Check Router1 Gi0/0 IP address by clicking the Router1 node in the diagram.',
  },
  {
    instruction:
      'Select PC1, correct the Default Gateway back to Router1 Gi0/0 (192.168.10.1), and click "Trace TCP Handshake".',
    expectedOutput: 'TCP [SYN] → TCP [SYN, ACK] → TCP [ACK] — Connection ESTABLISHED.',
  },
  {
    instruction: 'In the Browser Terminal Prototype, inspect OSPF adjacencies on Router1.',
    command: 'show ip ospf neighbor',
    expectedOutput: 'Neighbor ID 10.0.0.2 (FULL/DR) and 10.0.0.3 (FULL/BDR).',
  },
]

export default function CcnaScenarioWorkbench() {
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null)
  const [selectedFaultId, setSelectedFaultId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const scenarioParam = params.get('scenario')
    const matched = getCcnaLabById(scenarioParam)
    if (matched) {
      queueMicrotask(() => {
        if (cancelled) return
        setActiveScenarioId(matched.id)
        setSelectedFaultId(matched.faultScenarios[0]?.id ?? null)
      })
    }
    return () => {
      cancelled = true
    }
  }, [])

  const selectScenario = (scenarioId: string | null) => {
    const mod = scenarioId ? getCcnaLabById(scenarioId) : null
    if (mod) {
      setActiveScenarioId(mod.id)
      setSelectedFaultId(mod.faultScenarios[0]?.id ?? null)
      const url = new URL(window.location.href)
      url.searchParams.set('scenario', mod.id)
      window.history.replaceState({}, '', url.toString())
    } else {
      setActiveScenarioId(null)
      setSelectedFaultId(null)
      const url = new URL(window.location.href)
      url.searchParams.delete('scenario')
      window.history.replaceState({}, '', url.toString())
    }
  }

  const activeModule = getCcnaLabById(activeScenarioId)
  const activeFault =
    activeModule?.faultScenarios.find((f) => f.id === selectedFaultId) ??
    activeModule?.faultScenarios[0] ??
    null

  return (
    <div className="space-y-6">
      {/* Compact CCNA Protocol Switcher Bar */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--primary)]">
            <Network className="w-4 h-4" aria-hidden="true" />
            <span>Scenario &amp; Protocol Workbench</span>
          </div>
          <Link
            href="/docs/CCNA-Labs/Packet-Tracer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
          >
            <FolderDown className="w-3.5 h-3.5" aria-hidden="true" />
            Packet Tracer Archive
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Studio scenarios">
          <button
            type="button"
            role="tab"
            aria-selected={!activeModule}
            onClick={() => selectScenario(null)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-medium border transition-colors ${
              !activeModule
                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                : 'bg-[var(--surface)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            Default Studio Checkpoint
          </button>

          {CCNA_LAB_MODULES.map((mod) => {
            const isSelected = activeModule?.id === mod.id
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectScenario(mod.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                    : 'bg-[var(--surface)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                }`}
              >
                <span>{mod.protocolTag}</span>
              </button>
            )
          })}
        </div>
      </div>

      {activeModule ? (
        <div className="space-y-6">
          {/* Protocol Focus Header */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-mono font-medium text-[var(--primary)]">
                  {activeModule.protocolTag}
                </span>
                <span className="inline-flex items-center rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs text-[var(--muted-foreground)]">
                  {activeModule.difficulty}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {activeModule.estimatedTime}
              </span>
            </div>

            <h2 className="font-editorial text-2xl font-semibold text-[var(--foreground)]">
              {activeModule.title}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
              {activeModule.summary}
            </p>
          </section>

          {/* Topology Nodes & Links Map */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--foreground)] inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                Logical Topology ({activeModule.topologyNodes.length} Nodes)
              </h3>
              <span className="text-xs font-mono text-[var(--muted-foreground)]">
                {activeModule.topologyLinks.length} links
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeModule.topologyNodes.map((node) => (
                <div
                  key={node.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                      {node.label}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted-foreground)]">{node.role}</div>
                  {node.ip && (
                    <div className="mt-1.5 font-mono text-[11px] text-[var(--primary)]">
                      {node.ip}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <div className="text-xs font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                Interconnects &amp; Trunks
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {activeModule.topologyLinks.map((link, idx) => (
                  <li
                    key={`${link.from}-${link.to}-${idx}`}
                    className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  >
                    <Cable className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                    <div>
                      <span className="font-mono font-semibold text-[var(--foreground)]">
                        {link.from} ↔ {link.to}
                      </span>
                      <span className="block text-[var(--muted-foreground)] mt-0.5">{link.label}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Interactive Fault-Injection Selector */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--foreground)] inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" aria-hidden="true" />
                Fault-Injection Scenarios
              </h3>
              <span className="text-xs text-[var(--muted-foreground)]">
                Select a fault to inspect symptom, root cause, and IOS remediation
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeModule.faultScenarios.map((fault) => {
                const isSelected = activeFault?.id === fault.id
                return (
                  <button
                    key={fault.id}
                    type="button"
                    onClick={() => setSelectedFaultId(fault.id)}
                    className={`rounded-lg border px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-left transition-colors ${
                      isSelected
                        ? 'border-amber-500/60 bg-amber-500/10 text-[var(--foreground)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {fault.name}
                  </button>
                )
              })}
            </div>

            {activeFault && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Observed Symptom
                  </div>
                  <p className="mt-1 text-xs text-[var(--foreground)] leading-relaxed">
                    {activeFault.symptom}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
                    Root Cause
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {activeFault.rootCause}
                  </p>
                </div>

                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <Wrench className="w-3 h-3" aria-hidden="true" />
                    Expected IOS Fix Commands
                  </div>
                  <pre className="mt-1.5 overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--card)] p-3 text-xs font-mono text-[var(--foreground)]">
                    {activeFault.fixCommands.join('\n')}
                  </pre>
                </div>
              </div>
            )}
          </section>

          {/* IOS Verification Command Reference */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-3">
            <h3 className="text-base font-semibold text-[var(--foreground)] inline-flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              IOS Verification Commands
            </h3>
            <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              {activeModule.iosVerificationCommands.map((item) => (
                <div
                  key={item.command}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <code className="font-mono font-semibold text-[var(--primary)] break-all overflow-x-auto max-w-full">
                    {item.command}
                  </code>
                  <span className="text-[var(--muted-foreground)]">{item.purpose}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Scenario-Specific Checkpoint */}
          <InteractiveExercise
            key={activeModule.id}
            id={activeModule.id}
            title={activeModule.exercise.title}
            objective={activeModule.exercise.objective}
            steps={activeModule.exercise.steps}
            verificationPrompt={activeModule.exercise.verificationPrompt}
            expectedAnswer={activeModule.exercise.expectedAnswer}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>
              Running default Studio checkpoint. Select a CCNA protocol pill above to load a dedicated topology &amp; fault-injection module.
            </span>
          </div>
          <InteractiveExercise
            id="studio-tcp-ospf-checkpoint"
            title="Guided Troubleshooting: Verify Gateway & TCP Handshake"
            objective="Practice diagnosing an L3 misconfiguration and confirming end-to-end TCP reachability."
            steps={DEFAULT_STUDIO_STEPS}
            verificationPrompt="What is the Router1 Gi0/0 IPv4 address used as PC1's default gateway?"
            expectedAnswer="192.168.10.1"
          />
        </div>
      )}
    </div>
  )
}
