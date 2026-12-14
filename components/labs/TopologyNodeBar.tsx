'use client'

import { Network, Router, Server, Monitor } from 'lucide-react'

export interface SessionNodeView {
  id: string
  label: string
  role: 'router' | 'host' | 'switch'
  wsPath: string
}

export interface SessionLinkView {
  id: string
  endpoints: string[]
  subnet: string
  ips: Record<string, string>
}

interface TopologyNodeBarProps {
  nodes: SessionNodeView[]
  links: SessionLinkView[]
  activeNodeId: string
  switching: boolean
  onSelectNode: (node: SessionNodeView) => void
}

function RoleIcon({ role }: { role: SessionNodeView['role'] }) {
  if (role === 'router') return <Router className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
  if (role === 'switch') return <Network className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
  return <Monitor className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
}

export default function TopologyNodeBar({
  nodes,
  links,
  activeNodeId,
  switching,
  onSelectNode,
}: TopologyNodeBarProps) {
  if (nodes.length <= 1) return null

  return (
    <div className="border-b border-slate-800 bg-slate-950/90 px-5 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
          <Server className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          Topology Nodes ({nodes.length})
        </span>
        <span className="text-[11px] font-mono text-slate-500">
          Click any node to switch live terminal
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Topology nodes">
        {nodes.map((node) => {
          const isActive = node.id === activeNodeId
          return (
            <button
              key={node.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={switching && !isActive}
              onClick={() => onSelectNode(node)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg text-xs font-mono border transition-colors ${
                isActive
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 font-semibold'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-slate-100 disabled:opacity-50'
              }`}
            >
              <RoleIcon role={node.role} />
              <span>{node.label}</span>
              <span className="text-[10px] text-slate-400">({node.id})</span>
            </button>
          )
        })}
      </div>

      {links.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {links.map((link) => (
            <div
              key={link.id}
              className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-slate-800/90 bg-slate-900/60 px-2.5 py-1 text-[11px] font-mono text-slate-300 min-w-0 max-w-full break-words"
            >
              <span className="text-sky-300 font-semibold">
                {link.endpoints.join(' ↔ ')}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{link.subnet}</span>
              <span className="text-slate-600 min-w-0 break-words">
                (
                {Object.entries(link.ips)
                  .map(([n, ip]) => `${n}=${ip}`)
                  .join(', ')}
                )
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
