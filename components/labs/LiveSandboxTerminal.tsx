'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  ShieldCheck,
  WifiOff,
} from 'lucide-react'
import TerminalPrototype from './TerminalPrototype'
import { markLabCheckpoint } from '@/lib/labProgress'

interface RemoteScenario {
  id: string
  title: string
  description: string
  difficulty: string
  estimatedMinutes: number
}

interface ActiveSession {
  sessionId: string
  scenarioId: string
  token: string
  expiresAt: number
  wsPath: string
}

interface CheckpointResult {
  id: string
  title: string
  passed: boolean
  output: string
}

const ENGINE_URL = (process.env.NEXT_PUBLIC_LAB_ENGINE_URL || '').replace(/\/$/, '')

function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
}

export default function LiveSandboxTerminal() {
  const [engineStatus, setEngineStatus] = useState<'unconfigured' | 'checking' | 'online' | 'offline'>(
    ENGINE_URL ? 'checking' : 'unconfigured'
  )
  const [scenarios, setScenarios] = useState<RemoteScenario[]>([])
  const [selectedScenario, setSelectedScenario] = useState('linux-networking-basics')
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [booting, setBooting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [output, setOutput] = useState('')
  const [cmdInput, setCmdInput] = useState('')
  const [remainingSec, setRemainingSec] = useState<number>(0)
  const [checkpoints, setCheckpoints] = useState<CheckpointResult[] | null>(null)
  const [verifying, setVerifying] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const outputRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (!ENGINE_URL) return
    let cancelled = false
    ;(async () => {
      try {
        const [healthRes, scenRes] = await Promise.all([
          fetch(`${ENGINE_URL}/health`),
          fetch(`${ENGINE_URL}/v1/scenarios`),
        ])
        if (cancelled) return
        if (!healthRes.ok) {
          setEngineStatus('offline')
          return
        }
        const health = (await healthRes.json()) as { dockerReady?: boolean }
        if (!health.dockerReady) {
          setEngineStatus('offline')
          return
        }
        if (scenRes.ok) {
          const data = (await scenRes.json()) as { scenarios?: RemoteScenario[] }
          if (Array.isArray(data.scenarios) && data.scenarios.length > 0) {
            setScenarios(data.scenarios)
            setSelectedScenario(data.scenarios[0].id)
          }
        }
        setEngineStatus('online')
      } catch {
        if (!cancelled) setEngineStatus('offline')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!session) return
    const tick = () => {
      const left = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000))
      setRemainingSec(left)
      if (left === 0) {
        wsRef.current?.close()
        setSession(null)
      }
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [session])

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [output])

  useEffect(() => {
    return () => {
      wsRef.current?.close()
    }
  }, [])

  const launchSession = async () => {
    if (!ENGINE_URL) return
    setBooting(true)
    setError(null)
    setCheckpoints(null)
    setOutput('')

    try {
      const res = await fetch(`${ENGINE_URL}/v1/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: selectedScenario }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to launch sandbox.')
        return
      }

      const active: ActiveSession = {
        sessionId: data.sessionId,
        scenarioId: data.scenarioId,
        token: data.token,
        expiresAt: data.expiresAt,
        wsPath: data.wsPath,
      }
      setSession(active)

      const wsUrl = ENGINE_URL.replace(/^http/, 'ws') + active.wsPath
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onmessage = (evt) => {
        setOutput((prev) => (prev + stripAnsi(String(evt.data))).slice(-24000))
      }
      ws.onerror = () => {
        setError('WebSocket connection to sandbox terminal failed.')
      }
      ws.onclose = () => {
        wsRef.current = null
      }
    } catch {
      setError('Could not reach lab engine.')
    } finally {
      setBooting(false)
    }
  }

  const destroySession = async () => {
    if (!session || !ENGINE_URL) return
    wsRef.current?.close()
    try {
      await fetch(`${ENGINE_URL}/v1/sessions/${session.sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      })
    } catch {
      // ignore teardown errors
    }
    setSession(null)
    setCheckpoints(null)
  }

  const verifySession = async () => {
    if (!session || !ENGINE_URL) return
    setVerifying(true)
    setError(null)
    try {
      const res = await fetch(`${ENGINE_URL}/v1/sessions/${session.sessionId}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      })
      const data = (await res.json()) as { allPassed?: boolean; checkpoints?: CheckpointResult[]; error?: string }
      if (!res.ok) {
        setError(data.error || 'Verification failed.')
        return
      }
      const list = data.checkpoints || []
      setCheckpoints(list)
      if (data.allPassed) {
        markLabCheckpoint(`live:${session.scenarioId}`, `Live Sandbox: ${session.scenarioId}`, true)
      }
    } catch {
      setError('Failed to run checkpoint verification.')
    } finally {
      setVerifying(false)
    }
  }

  const sendLine = (e: React.FormEvent) => {
    e.preventDefault()
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    wsRef.current.send(JSON.stringify({ type: 'input', data: `${cmdInput}\n` }))
    setCmdInput('')
  }

  if (engineStatus !== 'online') {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>
              {engineStatus === 'unconfigured'
                ? 'Live Stage 4A Sandbox Engine not configured (running local Stage 3 browser prototype).'
                : engineStatus === 'checking'
                  ? 'Connecting to Stage 4A Lab Engine…'
                  : 'Stage 4A Lab Engine offline — using Stage 3 browser prototype.'}
            </span>
          </span>
          <span className="font-mono text-[11px]">NEXT_PUBLIC_LAB_ENGINE_URL</span>
        </div>
        <TerminalPrototype />
      </div>
    )
  }

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0')
  const ss = String(remainingSec % 60).padStart(2, '0')

  return (
    <div data-surface="instrument" className="rounded-2xl border border-slate-800 overflow-hidden">
      {/* Session Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          <span className="text-xs font-mono font-semibold text-slate-100">
            Stage 4A · Live Disposable Linux Sandbox
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            Isolated (--network=none)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!session ? (
            <>
              <select
                aria-label="Select lab scenario"
                value={selectedScenario}
                onChange={(e) => setSelectedScenario(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={booting}
                onClick={launchSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {booting ? 'Booting…' : 'Launch Sandbox'}
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-300">
                <Clock className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                TTL {mm}:{ss}
              </span>
              <button
                type="button"
                disabled={verifying}
                onClick={verifySession}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {verifying ? 'Verifying…' : 'Verify Checkpoints'}
              </button>
              <button
                type="button"
                onClick={destroySession}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 text-xs font-semibold hover:bg-red-500/20"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                Destroy
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-red-950/60 border-b border-red-500/40 text-xs text-red-200">
          {error}
        </div>
      )}

      {checkpoints && (
        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/80 space-y-1.5">
          {checkpoints.map((cp) => (
            <div key={cp.id} className="flex items-center gap-2 text-xs font-mono">
              {cp.passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              )}
              <span className={cp.passed ? 'text-emerald-300' : 'text-red-300'}>
                {cp.title}
              </span>
            </div>
          ))}
        </div>
      )}

      <pre
        ref={outputRef}
        className="h-80 overflow-y-auto px-5 py-4 font-mono text-xs text-slate-200 bg-[#080b10] whitespace-pre-wrap"
      >
        {session
          ? output || 'Connected to disposable Linux sandbox…'
          : 'Click "Launch Sandbox" to boot a hardened disposable Alpine Linux container with isolated workspace and server-side checkpoint checks.'}
      </pre>

      {session && (
        <form
          onSubmit={sendLine}
          className="flex items-center gap-2 px-5 py-3 border-t border-slate-800 bg-slate-950 font-mono text-xs"
        >
          <span className="text-emerald-400 shrink-0">$</span>
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            placeholder="Enter Linux command (e.g. cat README.txt, ip addr)…"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent outline-none text-slate-100 placeholder:text-slate-600"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400"
          >
            Send
          </button>
        </form>
      )}
    </div>
  )
}
