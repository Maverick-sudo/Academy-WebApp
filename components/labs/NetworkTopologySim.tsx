'use client'

import { useState } from 'react'
import {
  Play,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  Network,
} from 'lucide-react'
import { markLabCheckpoint, useLabProgress } from '@/lib/labProgress'

type DeviceId = 'pc1' | 'switch1' | 'router1' | 'pc2'

interface TopologyState {
  pc1: { ip: string; prefix: number; gateway: string; linkUp: boolean }
  switch1: { vlan10Up: boolean; trunkUp: boolean }
  router1: { gi00Ip: string; gi00Prefix: number; gi00Up: boolean; gi01Ip: string; gi01Prefix: number; gi01Up: boolean }
  pc2: { ip: string; prefix: number; gateway: string; linkUp: boolean }
}

interface PacketHop {
  step: number
  hop: string
  protocol: string
  detail: string
  status: 'ok' | 'fail'
}

const DEFAULT_TOPOLOGY: TopologyState = {
  pc1: { ip: '192.168.10.10', prefix: 24, gateway: '192.168.10.1', linkUp: true },
  switch1: { vlan10Up: true, trunkUp: true },
  router1: {
    gi00Ip: '192.168.10.1',
    gi00Prefix: 24,
    gi00Up: true,
    gi01Ip: '192.168.20.1',
    gi01Prefix: 24,
    gi01Up: true,
  },
  pc2: { ip: '192.168.20.20', prefix: 24, gateway: '192.168.20.1', linkUp: true },
}

function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return null
  let num = 0
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null
    const octet = Number(p)
    if (octet < 0 || octet > 255) return null
    num = (num << 8) | octet
  }
  return num >>> 0
}

function sameSubnet(ipA: string, ipB: string, prefix: number): boolean {
  const a = ipToInt(ipA)
  const b = ipToInt(ipB)
  if (a === null || b === null || prefix < 0 || prefix > 32) return false
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  return (a & mask) === (b & mask)
}

function simulateFlow(state: TopologyState, mode: 'ping' | 'tcp'): { ok: boolean; hops: PacketHop[]; summary: string } {
  const hops: PacketHop[] = []

  // Step 1: PC1 link & IP validation
  if (!state.pc1.linkUp) {
    hops.push({ step: 1, hop: 'PC1 (eth0)', protocol: 'L1', detail: 'Interface eth0 is administratively DOWN. Cannot transmit frames.', status: 'fail' })
    return { ok: false, hops, summary: 'Link failure on PC1 eth0.' }
  }
  if (ipToInt(state.pc1.ip) === null) {
    hops.push({ step: 1, hop: 'PC1', protocol: 'IPv4', detail: `Invalid IPv4 address "${state.pc1.ip}".`, status: 'fail' })
    return { ok: false, hops, summary: 'Invalid IPv4 address on PC1.' }
  }
  hops.push({
    step: 1,
    hop: 'PC1 → Switch1',
    protocol: 'ARP / L2',
    detail: `Destination ${state.pc2.ip} is outside ${state.pc1.ip}/${state.pc1.prefix}. Sending frame to gateway ${state.pc1.gateway}.`,
    status: 'ok',
  })

  // Step 2: Switch1 forwarding
  if (!state.switch1.vlan10Up || !state.switch1.trunkUp) {
    hops.push({
      step: 2,
      hop: 'Switch1',
      protocol: 'L2 / 802.1Q',
      detail: !state.switch1.vlan10Up
        ? 'Access port VLAN 10 is shut down. Frame dropped.'
        : 'Uplink trunk to Router1 Gi0/0 is down. Frame dropped.',
      status: 'fail',
    })
    return { ok: false, hops, summary: 'Layer 2 forwarding blocked at Switch1.' }
  }
  hops.push({
    step: 2,
    hop: 'Switch1 → Router1 (Gi0/0)',
    protocol: 'Ethernet',
    detail: 'MAC table lookup hit. Forwarding VLAN 10 frame over uplink to Router1.',
    status: 'ok',
  })

  // Step 3: Router1 ingress & gateway check
  if (!state.router1.gi00Up) {
    hops.push({ step: 3, hop: 'Router1 (Gi0/0)', protocol: 'L1/L2', detail: 'Interface Gi0/0 is DOWN. Packet dropped.', status: 'fail' })
    return { ok: false, hops, summary: 'Router1 ingress interface Gi0/0 is down.' }
  }
  if (state.pc1.gateway.trim() !== state.router1.gi00Ip.trim()) {
    hops.push({
      step: 3,
      hop: 'ARP Timeout',
      protocol: 'ARP',
      detail: `No ARP reply for configured gateway ${state.pc1.gateway}. Router1 Gi0/0 is ${state.router1.gi00Ip}.`,
      status: 'fail',
    })
    return { ok: false, hops, summary: `Gateway mismatch on PC1 (expected ${state.router1.gi00Ip}).` }
  }
  if (!sameSubnet(state.pc1.ip, state.router1.gi00Ip, state.pc1.prefix)) {
    hops.push({
      step: 3,
      hop: 'Router1 (Gi0/0)',
      protocol: 'IPv4',
      detail: `PC1 (${state.pc1.ip}/${state.pc1.prefix}) is not in the same subnet as Gi0/0 (${state.router1.gi00Ip}/${state.router1.gi00Prefix}).`,
      status: 'fail',
    })
    return { ok: false, hops, summary: 'Subnet mismatch between PC1 and Router1 Gi0/0.' }
  }
  hops.push({
    step: 3,
    hop: 'Router1 (RIB Lookup)',
    protocol: 'IPv4',
    detail: `Matched connected route ${state.router1.gi01Ip}/${state.router1.gi01Prefix} via Gi0/1. Decrementing TTL (64 → 63).`,
    status: 'ok',
  })

  // Step 4: Router1 egress & PC2 reachability
  if (!state.router1.gi01Up) {
    hops.push({ step: 4, hop: 'Router1 (Gi0/1)', protocol: 'ICMP', detail: 'Interface Gi0/1 is DOWN. Router returns Destination Host Unreachable.', status: 'fail' })
    return { ok: false, hops, summary: 'Router1 egress interface Gi0/1 is down.' }
  }
  if (!state.pc2.linkUp) {
    hops.push({ step: 4, hop: 'PC2 (eth0)', protocol: 'ARP', detail: 'PC2 eth0 is DOWN. ARP request timed out.', status: 'fail' })
    return { ok: false, hops, summary: 'PC2 interface is down.' }
  }
  if (!sameSubnet(state.pc2.ip, state.router1.gi01Ip, state.pc2.prefix) || !sameSubnet(state.pc2.ip, state.router1.gi01Ip, state.router1.gi01Prefix)) {
    hops.push({
      step: 4,
      hop: 'Router1 → PC2',
      protocol: 'IPv4',
      detail: `Subnet mask mismatch: PC2 (${state.pc2.ip}/${state.pc2.prefix}) vs Router1 Gi0/1 (${state.router1.gi01Ip}/${state.router1.gi01Prefix}).`,
      status: 'fail',
    })
    return { ok: false, hops, summary: 'Subnet mask mismatch on PC2 / Router1 Gi0/1.' }
  }

  // Step 5: Return path (PC2 gateway check)
  if (state.pc2.gateway.trim() !== state.router1.gi01Ip.trim()) {
    hops.push({
      step: 5,
      hop: 'PC2 Return Path',
      protocol: 'IPv4',
      detail: `PC2 received request, but return gateway ${state.pc2.gateway} does not match Router1 Gi0/1 (${state.router1.gi01Ip}). Reply timed out.`,
      status: 'fail',
    })
    return { ok: false, hops, summary: 'Return path broken: PC2 default gateway mismatch.' }
  }

  if (mode === 'ping') {
    hops.push({
      step: 4,
      hop: 'Router1 → PC2',
      protocol: 'ICMP Echo Request',
      detail: `Delivered to ${state.pc2.ip} (TTL=63, seq=1).`,
      status: 'ok',
    })
    hops.push({
      step: 5,
      hop: 'PC2 → Router1 → PC1',
      protocol: 'ICMP Echo Reply',
      detail: `64 bytes from ${state.pc2.ip}: icmp_seq=1 ttl=63 time=1.42 ms`,
      status: 'ok',
    })
    return { ok: true, hops, summary: 'Ping succeeded (0% packet loss, RTT 1.42 ms).' }
  }

  hops.push({
    step: 4,
    hop: 'PC1 → PC2',
    protocol: 'TCP [SYN]',
    detail: `${state.pc1.ip}:51422 → ${state.pc2.ip}:443 [SYN] Seq=0 Win=64240 MSS=1460`,
    status: 'ok',
  })
  hops.push({
    step: 5,
    hop: 'PC2 → PC1',
    protocol: 'TCP [SYN, ACK]',
    detail: `${state.pc2.ip}:443 → ${state.pc1.ip}:51422 [SYN, ACK] Seq=0 Ack=1 Win=65160`,
    status: 'ok',
  })
  hops.push({
    step: 6,
    hop: 'PC1 → PC2',
    protocol: 'TCP [ACK]',
    detail: `${state.pc1.ip}:51422 → ${state.pc2.ip}:443 [ACK] Seq=1 Ack=1 — Connection ESTABLISHED`,
    status: 'ok',
  })
  return { ok: true, hops, summary: 'TCP three-way handshake ESTABLISHED cleanly.' }
}

export default function NetworkTopologySim() {
  const [state, setState] = useState<TopologyState>(DEFAULT_TOPOLOGY)
  const [selected, setSelected] = useState<DeviceId>('pc1')
  const [faultInjected, setFaultInjected] = useState<string | null>(null)
  const [result, setResult] = useState<{ ok: boolean; hops: PacketHop[]; summary: string } | null>(null)
  const progress = useLabProgress()
  const labCompleted = Boolean(progress['topology-troubleshoot'])

  const runSimulation = (mode: 'ping' | 'tcp') => {
    const sim = simulateFlow(state, mode)
    setResult(sim)
    if (sim.ok && faultInjected) {
      markLabCheckpoint('topology-troubleshoot', 'Troubleshoot Inter-VLAN Routing Fault', true)
      setFaultInjected(null)
    }
  }

  const injectFault = (kind: 'gateway' | 'shutdown' | 'subnet') => {
    if (kind === 'gateway') {
      setState({ ...DEFAULT_TOPOLOGY, pc1: { ...DEFAULT_TOPOLOGY.pc1, gateway: '192.168.10.254' } })
      setSelected('pc1')
      setFaultInjected('PC1 default gateway misconfigured')
    } else if (kind === 'shutdown') {
      setState({ ...DEFAULT_TOPOLOGY, router1: { ...DEFAULT_TOPOLOGY.router1, gi01Up: false } })
      setSelected('router1')
      setFaultInjected('Router1 Gi0/1 interface shut down')
    } else {
      setState({ ...DEFAULT_TOPOLOGY, pc2: { ...DEFAULT_TOPOLOGY.pc2, prefix: 30 } })
      setSelected('pc2')
      setFaultInjected('PC2 subnet mask misconfigured (/30)')
    }
    setResult(null)
  }

  const resetAll = () => {
    setState(DEFAULT_TOPOLOGY)
    setFaultInjected(null)
    setResult(null)
  }

  const link12Up = state.pc1.linkUp && state.switch1.vlan10Up
  const link23Up = state.switch1.trunkUp && state.router1.gi00Up
  const link34Up = state.router1.gi01Up && state.pc2.linkUp

  return (
    <div
      data-surface="instrument"
      className="rounded-2xl border border-slate-800 p-5 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
            <Network className="w-4 h-4" aria-hidden="true" />
            <span>Interactive Topology Simulator · Browser Simulator</span>
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-100">
            Inter-VLAN Routing &amp; TCP Handshake Lab
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Select any device to inspect or edit its IP configuration, inject a fault, and trace packets hop by hop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {labCompleted && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Fault solved
            </span>
          )}
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-300 hover:border-slate-500"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive SVG Topology */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-end sm:hidden text-[11px] font-mono text-slate-400">
          <span>Scroll diagram ↔</span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 overflow-x-auto">
        <svg
          viewBox="0 0 760 190"
          className="w-full min-w-[600px] h-auto"
          role="img"
          aria-label="Interactive network topology: PC1 connected to Switch1, Switch1 connected to Router1, Router1 connected to PC2"
        >
          {/* Links */}
          <line x1="125" y1="88" x2="255" y2="88" stroke={link12Up ? '#10b981' : '#ef4444'} strokeWidth="3" strokeDasharray={link12Up ? undefined : '6 4'} />
          <line x1="355" y1="88" x2="465" y2="88" stroke={link23Up ? '#10b981' : '#ef4444'} strokeWidth="3" strokeDasharray={link23Up ? undefined : '6 4'} />
          <line x1="565" y1="88" x2="645" y2="88" stroke={link34Up ? '#10b981' : '#ef4444'} strokeWidth="3" strokeDasharray={link34Up ? undefined : '6 4'} />

          {/* Link labels */}
          <text x="190" y="76" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">VLAN 10</text>
          <text x="410" y="76" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">Gi0/0</text>
          <text x="605" y="76" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">Gi0/1</text>

          {/* Nodes */}
          {([
            { id: 'pc1' as const, x: 25, label: 'PC1', sub: `${state.pc1.ip}/${state.pc1.prefix}`, up: state.pc1.linkUp },
            { id: 'switch1' as const, x: 255, label: 'Switch1', sub: 'L2 Access/Trunk', up: state.switch1.vlan10Up && state.switch1.trunkUp },
            { id: 'router1' as const, x: 465, label: 'Router1', sub: 'L3 Gateway', up: state.router1.gi00Up && state.router1.gi01Up },
            { id: 'pc2' as const, x: 645, label: 'PC2', sub: `${state.pc2.ip}/${state.pc2.prefix}`, up: state.pc2.linkUp },
          ]).map((node) => {
            const isSel = selected === node.id
            return (
              <g
                key={node.id}
                onClick={() => setSelected(node.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Select ${node.label}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelected(node.id)
                  }
                }}
              >
                <rect
                  x={node.x}
                  y="48"
                  width="100"
                  height="80"
                  rx="10"
                  fill={isSel ? '#1e293b' : '#0f172a'}
                  stroke={isSel ? '#10b981' : node.up ? '#334155' : '#ef4444'}
                  strokeWidth={isSel ? '2.5' : '1.5'}
                />
                <circle cx={node.x + 86} cy="62" r="4.5" fill={node.up ? '#10b981' : '#ef4444'} />
                <text x={node.x + 50} y="84" textAnchor="middle" fill="#f8fafc" fontSize="14" fontWeight="600">
                  {node.label}
                </text>
                <text x={node.x + 50} y="106" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                  {node.sub}
                </text>
              </g>
            )
          })}
        </svg>
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runSimulation('ping')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition-colors"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            Run Ping (PC1 → PC2)
          </button>
          <button
            type="button"
            onClick={() => runSimulation('tcp')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold text-xs hover:bg-emerald-500/20 transition-colors"
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            Trace TCP Handshake
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 inline-flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            Inject fault:
          </span>
          <button
            type="button"
            onClick={() => injectFault('gateway')}
            className="px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400"
          >
            Bad Gateway
          </button>
          <button
            type="button"
            onClick={() => injectFault('shutdown')}
            className="px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400"
          >
            Shutdown Gi0/1
          </button>
          <button
            type="button"
            onClick={() => injectFault('subnet')}
            className="px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400"
          >
            Bad Subnet Mask
          </button>
        </div>
      </div>

      {faultInjected && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Active fault scenario: <strong>{faultInjected}</strong>. Run a trace to diagnose it, fix the configuration below, and re-run to verify.
        </div>
      )}

      {/* Inspector + Packet Trace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Selected Device Config */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider font-mono">
              Device Config · {selected.toUpperCase()}
            </h3>
            <span className="text-[11px] text-slate-400">Click topology nodes to switch</span>
          </div>

          {selected === 'pc1' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">IPv4 Address</span>
                <input
                  value={state.pc1.ip}
                  onChange={(e) => setState({ ...state, pc1: { ...state.pc1, ip: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">CIDR Prefix</span>
                <input
                  type="number"
                  min={8}
                  max={30}
                  value={state.pc1.prefix}
                  onChange={(e) => setState({ ...state, pc1: { ...state.pc1, prefix: Number(e.target.value) } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Default Gateway</span>
                <input
                  value={state.pc1.gateway}
                  onChange={(e) => setState({ ...state, pc1: { ...state.pc1, gateway: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="flex items-center gap-2 sm:pt-5 text-slate-200">
                <input
                  type="checkbox"
                  checked={state.pc1.linkUp}
                  onChange={(e) => setState({ ...state, pc1: { ...state.pc1, linkUp: e.target.checked } })}
                />
                Interface eth0 UP
              </label>
            </div>
          )}

          {selected === 'switch1' && (
            <div className="space-y-2.5 text-xs text-slate-200">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={state.switch1.vlan10Up}
                  onChange={(e) => setState({ ...state, switch1: { ...state.switch1, vlan10Up: e.target.checked } })}
                />
                Access Port Fa0/1 (VLAN 10 → PC1) UP
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={state.switch1.trunkUp}
                  onChange={(e) => setState({ ...state, switch1: { ...state.switch1, trunkUp: e.target.checked } })}
                />
                Trunk Uplink Gi0/1 (→ Router1) UP
              </label>
            </div>
          )}

          {selected === 'router1' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Gi0/0 IP (VLAN 10)</span>
                <input
                  value={state.router1.gi00Ip}
                  onChange={(e) => setState({ ...state, router1: { ...state.router1, gi00Ip: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="flex items-center gap-2 sm:pt-5 text-slate-200">
                <input
                  type="checkbox"
                  checked={state.router1.gi00Up}
                  onChange={(e) => setState({ ...state, router1: { ...state.router1, gi00Up: e.target.checked } })}
                />
                Gi0/0 UP
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Gi0/1 IP (VLAN 20)</span>
                <input
                  value={state.router1.gi01Ip}
                  onChange={(e) => setState({ ...state, router1: { ...state.router1, gi01Ip: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="flex items-center gap-2 sm:pt-5 text-slate-200">
                <input
                  type="checkbox"
                  checked={state.router1.gi01Up}
                  onChange={(e) => setState({ ...state, router1: { ...state.router1, gi01Up: e.target.checked } })}
                />
                Gi0/1 UP
              </label>
            </div>
          )}

          {selected === 'pc2' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">IPv4 Address</span>
                <input
                  value={state.pc2.ip}
                  onChange={(e) => setState({ ...state, pc2: { ...state.pc2, ip: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">CIDR Prefix</span>
                <input
                  type="number"
                  min={8}
                  max={30}
                  value={state.pc2.prefix}
                  onChange={(e) => setState({ ...state, pc2: { ...state.pc2, prefix: Number(e.target.value) } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Default Gateway</span>
                <input
                  value={state.pc2.gateway}
                  onChange={(e) => setState({ ...state, pc2: { ...state.pc2, gateway: e.target.value } })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="flex items-center gap-2 sm:pt-5 text-slate-200">
                <input
                  type="checkbox"
                  checked={state.pc2.linkUp}
                  onChange={(e) => setState({ ...state, pc2: { ...state.pc2, linkUp: e.target.checked } })}
                />
                Interface eth0 UP
              </label>
            </div>
          )}
        </div>

        {/* Packet Trace Output */}
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider font-mono">
              Packet Trace
            </h3>
            {result && (
              <span className={`inline-flex items-center gap-1 text-xs font-medium ${result.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {result.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                {result.ok ? 'PASS' : 'FAILED'}
              </span>
            )}
          </div>

          {!result ? (
            <p className="text-xs text-slate-400 font-mono py-6 text-center">
              Click &ldquo;Run Ping&rdquo; or &ldquo;Trace TCP Handshake&rdquo; to inspect packet flow.
            </p>
          ) : (
            <div className="space-y-2">
              <p className={`text-xs font-medium ${result.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                {result.summary}
              </p>
              <ol className="space-y-1.5 font-mono text-[11px]">
                {result.hops.map((hop, idx) => (
                  <li
                    key={idx}
                    className={`rounded-md px-2.5 py-2 border ${
                      hop.status === 'ok'
                        ? 'border-slate-800 bg-slate-900/70 text-slate-200'
                        : 'border-red-500/40 bg-red-950/40 text-red-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mb-0.5">
                      <span>{hop.hop}</span>
                      <span className="text-emerald-400">{hop.protocol}</span>
                    </div>
                    <div>{hop.detail}</div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
