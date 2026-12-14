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
  Network,
  LogIn,
  LogOut,
} from 'lucide-react'
import TerminalPrototype from './TerminalPrototype'
import TopologyNodeBar, {
  type SessionLinkView,
  type SessionNodeView,
} from './TopologyNodeBar'
import { markLabCheckpoint } from '@/lib/labProgress'

interface RemoteScenario {
  id: string
  title: string
  description: string
  difficulty: string
  estimatedMinutes: number
  mode?: 'single' | 'topology' | 'microvm'
  requiresAuth?: boolean
  nodeCount?: number
}

interface ActiveSession {
  sessionId: string
  scenarioId: string
  mode: 'single' | 'topology' | 'microvm'
  token: string
  expiresAt: number
  wsPath: string
  nodes: SessionNodeView[]
  links: SessionLinkView[]
}

interface CheckpointResult {
  id: string
  title: string
  node?: string
  passed: boolean
  output: string
}

const ENGINE_URL = (process.env.NEXT_PUBLIC_LAB_ENGINE_URL || '').replace(/\/$/, '')
const DISCOVERY_TIMEOUT_MS = 5000
const WS_PATH_RE = /^\/v1\/sessions\/[a-f0-9]+\/(terminal|nodes\/[a-z0-9_-]+\/terminal)$/i
const SCENARIO_PARAM_RE = /^[a-z0-9][a-z0-9-]{0,63}$/i

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_state: 'GitHub sign-in session expired or invalid. Please try signing in again.',
  token_exchange_failed: 'GitHub sign-in failed during token exchange. Please try again.',
  missing_access_token: 'GitHub did not return an access token. Please try again.',
  user_fetch_failed: 'Could not verify your GitHub profile. Please try again.',
  invalid_user_profile: 'GitHub returned an incomplete user profile.',
  oauth_network_error: 'Network error while contacting GitHub. Please try again.',
}

function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
}

async function readJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text()
    if (!text) return null
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

export default function LiveSandboxTerminal() {
  const [engineStatus, setEngineStatus] = useState<'unconfigured' | 'checking' | 'online' | 'offline'>(
    ENGINE_URL ? 'checking' : 'unconfigured'
  )
  const [scenarios, setScenarios] = useState<RemoteScenario[]>([])
  const [selectedScenario, setSelectedScenario] = useState('linux-networking-basics')
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [activeNodeId, setActiveNodeId] = useState<string>('main')
  const [wsState, setWsState] = useState<'idle' | 'connecting' | 'open' | 'closed'>('idle')
  const [switchingNode, setSwitchingNode] = useState(false)
  const [booting, setBooting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nodeOutputs, setNodeOutputs] = useState<Record<string, string>>({})
  const [cmdInput, setCmdInput] = useState('')
  const [remainingSec, setRemainingSec] = useState<number>(0)
  const [checkpoints, setCheckpoints] = useState<CheckpointResult[] | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [authState, setAuthState] = useState<{
    configured: boolean
    authenticated: boolean
    login?: string
    token?: string
    expiresAt?: number
  }>({ configured: false, authenticated: false })

  const wsRef = useRef<WebSocket | null>(null)
  const intentionalCloseRef = useRef(false)
  const connectGenRef = useRef(0)
  const switchTimerRef = useRef<number | null>(null)
  const mountedRef = useRef(true)
  const requestedScenarioRef = useRef<string | null>(null)
  const outputRef = useRef<HTMLPreElement>(null)

  const currentOutput = nodeOutputs[activeNodeId] || ''

  const cancelPendingSwitch = () => {
    connectGenRef.current += 1
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current)
      switchTimerRef.current = null
    }
  }

  useEffect(() => {
    mountedRef.current = true
    // Surface OAuth callback error banners, capture ?scenario=, and clean ?authError from the URL
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      const scenarioParam = url.searchParams.get('scenario')?.trim()
      if (scenarioParam && SCENARIO_PARAM_RE.test(scenarioParam)) {
        requestedScenarioRef.current = scenarioParam
        setSelectedScenario(scenarioParam)
      }
      const authErr = url.searchParams.get('authError')
      if (authErr) {
        setError(AUTH_ERROR_MESSAGES[authErr] || 'GitHub sign-in failed. Please try again.')
        url.searchParams.delete('authError')
        window.history.replaceState({}, '', url.pathname + url.search + url.hash)
      }
    }
    return () => {
      mountedRef.current = false
      cancelPendingSwitch()
      intentionalCloseRef.current = true
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!ENGINE_URL) return
    // Prevent silent browser mixed-content blocks when HTTPS app points to plain HTTP engine
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      /^http:\/\//i.test(ENGINE_URL)
    ) {
      setEngineStatus('offline')
      return
    }

    let cancelled = false
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS)

    ;(async () => {
      try {
        const [healthRes, scenRes, authRes] = await Promise.all([
          fetch(`${ENGINE_URL}/health`, { signal: controller.signal }),
          fetch(`${ENGINE_URL}/v1/scenarios`, { signal: controller.signal }),
          fetch('/api/auth/token/', { cache: 'no-store', signal: controller.signal }).catch(() => null),
        ])
        if (cancelled) return
        if (authRes && authRes.ok) {
          const authData = await readJsonSafe<{
            configured?: boolean
            authenticated?: boolean
            login?: string
            token?: string
            expiresAt?: number
          }>(authRes)
          if (authData) {
            setAuthState({
              configured: Boolean(authData.configured),
              authenticated: Boolean(authData.authenticated),
              login: authData.login,
              token: authData.token,
              expiresAt: authData.expiresAt,
            })
          }
        }
        if (!healthRes.ok) {
          setEngineStatus('offline')
          return
        }
        const health = await readJsonSafe<{ dockerReady?: boolean }>(healthRes)
        if (!health?.dockerReady) {
          setEngineStatus('offline')
          return
        }
        if (scenRes.ok) {
          const data = await readJsonSafe<{ scenarios?: RemoteScenario[] }>(scenRes)
          if (Array.isArray(data?.scenarios) && data.scenarios.length > 0) {
            setScenarios(data.scenarios)
            const requested = requestedScenarioRef.current
            const matched = requested ? data.scenarios.find((s) => s.id === requested) : null
            setSelectedScenario(matched ? matched.id : data.scenarios[0].id)
          }
        }
        setEngineStatus('online')
      } catch {
        if (!cancelled) setEngineStatus('offline')
      } finally {
        window.clearTimeout(timer)
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    if (!session) return
    const tick = () => {
      const left = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000))
      setRemainingSec(left)
      if (left === 0) {
        cancelPendingSwitch()
        intentionalCloseRef.current = true
        wsRef.current?.close()
        wsRef.current = null
        setWsState('closed')
        setSwitchingNode(false)
        setSession(null)
        setError('Sandbox session TTL expired. Launch a new sandbox to continue.')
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
  }, [currentOutput, activeNodeId])

  const connectNodeSocket = (active: ActiveSession, targetWsPath: string, nodeId: string) => {
    cancelPendingSwitch()
    const myGen = connectGenRef.current

    if (!WS_PATH_RE.test(targetWsPath)) {
      setSwitchingNode(false)
      setWsState('closed')
      setError('Invalid terminal WebSocket path returned by lab engine.')
      return
    }

    const openSocket = () => {
      if (!mountedRef.current || connectGenRef.current !== myGen) return
      intentionalCloseRef.current = false
      setWsState('connecting')
      setActiveNodeId(nodeId)

      const wsUrl = ENGINE_URL.replace(/^http/i, 'ws') + targetWsPath
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      let wsAuthed = false
      ws.onopen = () => {
        if (wsRef.current !== ws || connectGenRef.current !== myGen) return
        // Authenticate over the encrypted WS channel (never via URL query params)
        ws.send(JSON.stringify({ type: 'auth', token: active.token }))
      }
      ws.onmessage = (evt) => {
        if (wsRef.current !== ws || connectGenRef.current !== myGen) return
        const raw = String(evt.data)
        if (!wsAuthed && raw.startsWith('{') && raw.endsWith('}')) {
          try {
            const ctrl = JSON.parse(raw) as { type?: string }
            if (ctrl.type === 'auth_ok') {
              wsAuthed = true
              setWsState('open')
              setSwitchingNode(false)
              return
            }
          } catch {
            // fall through to terminal output
          }
        }
        if (!wsAuthed) {
          wsAuthed = true
          setWsState('open')
          setSwitchingNode(false)
        }
        setNodeOutputs((prev) => ({
          ...prev,
          [nodeId]: ((prev[nodeId] || '') + stripAnsi(raw)).slice(-24000),
        }))
      }
      ws.onerror = () => {
        if (wsRef.current !== ws || connectGenRef.current !== myGen) return
        setSwitchingNode(false)
        setError('WebSocket connection to sandbox terminal failed.')
      }
      ws.onclose = (evt) => {
        if (wsRef.current !== ws) return
        wsRef.current = null
        setWsState('closed')
        setSwitchingNode(false)
        if (!intentionalCloseRef.current && connectGenRef.current === myGen) {
          const reason = evt.reason ? ` (${evt.reason})` : ''
          setError(`Sandbox terminal disconnected${reason}. Click the node tab to reconnect or destroy the sandbox.`)
        }
      }
    }

    // If switching nodes, wait for prior socket close so server releases single-socket lock cleanly
    const prior = wsRef.current
    if (prior && prior.readyState !== WebSocket.CLOSED) {
      intentionalCloseRef.current = true
      wsRef.current = null
      let opened = false
      const proceed = () => {
        if (opened || connectGenRef.current !== myGen) return
        opened = true
        if (switchTimerRef.current !== null) {
          window.clearTimeout(switchTimerRef.current)
          switchTimerRef.current = null
        }
        openSocket()
      }
      prior.addEventListener('close', proceed, { once: true })
      prior.close(1000, 'Switching node')
      switchTimerRef.current = window.setTimeout(proceed, 600)
    } else {
      openSocket()
    }
  }

  const signOutLearner = async () => {
    try {
      const res = await fetch('/api/auth/token/', { method: 'DELETE' })
      if (!res.ok) {
        setError(`Could not complete sign-out (HTTP ${res.status}). Please retry.`)
        return
      }
      setAuthState((prev) => ({
        configured: prev.configured,
        authenticated: false,
      }))
    } catch {
      setError('Network error while signing out. Please retry.')
    }
  }

  const launchSession = async () => {
    if (!ENGINE_URL) return
    const selectedMeta = scenarios.find((s) => s.id === selectedScenario)
    const needsAuth = Boolean(selectedMeta?.requiresAuth || selectedMeta?.mode === 'microvm')
    if (needsAuth) {
      if (!authState.configured) {
        setError('GitHub authentication is not enabled on this deployment yet for MicroVM labs.')
        return
      }
      const expired = typeof authState.expiresAt === 'number' && authState.expiresAt <= Date.now()
      if (!authState.authenticated || !authState.token || expired) {
        if (expired) {
          setAuthState((prev) => ({ configured: prev.configured, authenticated: false }))
        }
        setError('Sign in with GitHub first to launch hardware-isolated MicroVM security labs.')
        return
      }
    }

    setBooting(true)
    setError(null)
    setCheckpoints(null)
    setNodeOutputs({})
    setWsState('connecting')
    intentionalCloseRef.current = false

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (needsAuth && authState.token) {
        headers.Authorization = `Bearer ${authState.token}`
      }
      const res = await fetch(`${ENGINE_URL}/v1/sessions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ scenarioId: selectedScenario }),
      })
      if (!mountedRef.current) return

      const data = await readJsonSafe<{
        sessionId?: string
        scenarioId?: string
        mode?: 'single' | 'topology' | 'microvm'
        token?: string
        expiresAt?: number
        wsPath?: string
        nodes?: SessionNodeView[]
        links?: SessionLinkView[]
        error?: string
      }>(res)

      if (
        !res.ok ||
        !data?.sessionId ||
        !data.token ||
        !data.wsPath ||
        !WS_PATH_RE.test(data.wsPath) ||
        typeof data.expiresAt !== 'number'
      ) {
        setWsState('idle')
        if (res.status === 401) {
          setAuthState((prev) => ({ configured: prev.configured, authenticated: false }))
        }
        setError(data?.error || `Failed to launch sandbox (HTTP ${res.status}).`)
        return
      }

      const nodes: SessionNodeView[] =
        Array.isArray(data.nodes) && data.nodes.length > 0
          ? data.nodes
          : [{ id: 'main', label: 'Linux Sandbox', role: 'host', wsPath: data.wsPath }]

      const active: ActiveSession = {
        sessionId: data.sessionId,
        scenarioId: data.scenarioId || selectedScenario,
        mode:
          data.mode === 'microvm'
            ? 'microvm'
            : data.mode === 'topology'
              ? 'topology'
              : 'single',
        token: data.token,
        expiresAt: data.expiresAt,
        wsPath: data.wsPath,
        nodes,
        links: Array.isArray(data.links) ? data.links : [],
      }

      setSession(active)
      const firstNode = nodes[0]
      connectNodeSocket(active, firstNode.wsPath, firstNode.id)
    } catch {
      if (!mountedRef.current) return
      setWsState('idle')
      setError('Could not reach lab engine.')
    } finally {
      if (mountedRef.current) setBooting(false)
    }
  }

  const handleSelectNode = (node: SessionNodeView) => {
    if (!session) return
    if (node.id === activeNodeId && wsState !== 'closed') return
    setError(null)
    setSwitchingNode(true)
    connectNodeSocket(session, node.wsPath, node.id)
  }

  const destroySession = async () => {
    if (!session || !ENGINE_URL) return
    cancelPendingSwitch()
    intentionalCloseRef.current = true
    wsRef.current?.close()
    wsRef.current = null
    setWsState('idle')
    setSwitchingNode(false)

    let teardownWarning: string | null = null
    try {
      const res = await fetch(`${ENGINE_URL}/v1/sessions/${session.sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      })
      if (!res.ok && res.status !== 404) {
        const data = await readJsonSafe<{ error?: string }>(res)
        teardownWarning =
          data?.error ||
          `Could not confirm remote session teardown (HTTP ${res.status}). It will expire automatically.`
      }
    } catch {
      teardownWarning =
        'Could not reach lab engine to confirm session teardown. It will expire automatically.'
    }
    setSession(null)
    setCheckpoints(null)
    setNodeOutputs({})
    setError(teardownWarning)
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
      const data = await readJsonSafe<{
        allPassed?: boolean
        checkpoints?: CheckpointResult[]
        error?: string
      }>(res)
      if (!res.ok || !data) {
        setError(data?.error || `Verification failed (HTTP ${res.status}).`)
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
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setError('Terminal is not connected. Destroy and launch a new sandbox to run commands.')
      return
    }
    wsRef.current.send(JSON.stringify({ type: 'input', data: `${cmdInput}\n` }))
    setCmdInput('')
  }

  if (engineStatus !== 'online') {
    return (
      <div id="live-sandbox" className="space-y-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>
              {engineStatus === 'unconfigured'
                ? 'Live Sandbox Engine not configured — running local Browser Simulator.'
                : engineStatus === 'checking'
                  ? 'Connecting to Live Lab Engine…'
                  : 'Live Lab Engine unavailable — using local Browser Simulator.'}
            </span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider">Prototype Mode</span>
        </div>
        <TerminalPrototype />
      </div>
    )
  }

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0')
  const ss = String(remainingSec % 60).padStart(2, '0')
  const isTopology = session?.mode === 'topology'
  const isMicroVm = session?.mode === 'microvm'

  return (
    <div id="live-sandbox" data-surface="instrument" className="rounded-2xl border border-slate-800 overflow-hidden">
      {/* Session Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-2.5">
          {isTopology ? (
            <Network className="w-4 h-4 text-sky-400" aria-hidden="true" />
          ) : (
            <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          )}
          <span className="text-xs font-mono font-semibold text-slate-100">
            {isMicroVm
              ? 'Hardware-Isolated MicroVM'
              : isTopology
                ? 'Multi-Node Network Sandbox'
                : 'Isolated Container Sandbox'}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            {isMicroVm
              ? 'KVM Isolated (No NAT)'
              : isTopology
                ? 'Isolated (--internal)'
                : 'Isolated (--network=none)'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!session ? (
            <>
              {authState.configured && !authState.authenticated && (
                <a
                  href="/api/auth/github/"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-slate-700 bg-slate-950 text-slate-200 text-xs font-medium hover:border-slate-500"
                >
                  <LogIn className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  Sign in with GitHub
                </a>
              )}
              {authState.authenticated && (
                <button
                  type="button"
                  onClick={signOutLearner}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 text-xs font-mono hover:border-slate-500"
                >
                  <span>@{authState.login}</span>
                  <LogOut className="w-3 h-3 text-slate-400" aria-hidden="true" />
                </button>
              )}
              <select
                aria-label="Select lab scenario"
                value={selectedScenario}
                onChange={(e) => setSelectedScenario(e.target.value)}
                className="w-full sm:w-auto max-w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.mode === 'microvm'
                      ? '[MicroVM · Auth] '
                      : sc.mode === 'topology'
                        ? `[${sc.nodeCount || 2}-Node] `
                        : ''}
                    {sc.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={booting}
                onClick={launchSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-60"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {verifying ? 'Verifying…' : 'Verify Checkpoints'}
              </button>
              <button
                type="button"
                onClick={destroySession}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 text-xs font-semibold hover:bg-red-500/20"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                Destroy
              </button>
            </>
          )}
        </div>
      </div>

      {session && session.nodes.length > 1 && (
        <TopologyNodeBar
          nodes={session.nodes}
          links={session.links}
          activeNodeId={activeNodeId}
          switching={switchingNode}
          onSelectNode={handleSelectNode}
        />
      )}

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
              {cp.node && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300">
                  {cp.node}
                </span>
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
          ? currentOutput ||
            (wsState === 'connecting'
              ? `Connecting to ${activeNodeId} terminal…`
              : wsState === 'closed'
                ? 'Terminal connection closed.'
                : `Connected to ${activeNodeId}…`)
          : 'Select a Linux sandbox or multi-node OSPF/BGP/VLAN topology and click "Launch Sandbox" to boot isolated containers with server-side checkpoint checks.'}
      </pre>

      {session && (
        <form
          onSubmit={sendLine}
          className="flex items-center gap-2 px-4 sm:px-5 py-3 border-t border-slate-800 bg-slate-950 font-mono text-xs"
        >
          <span className="text-emerald-400 shrink-0">
            {isTopology || isMicroVm ? `${activeNodeId}$` : '$'}
          </span>
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            disabled={wsState !== 'open'}
            placeholder={
              wsState === 'open'
                ? isTopology
                  ? 'Enter command (e.g. cat README.txt, vtysh, ip -br addr)…'
                  : 'Enter Linux command (e.g. cat README.txt, ip addr)…'
                : wsState === 'connecting'
                  ? `Connecting to ${activeNodeId}…`
                  : 'Terminal disconnected — destroy and launch a new sandbox'
            }
            autoComplete="off"
            spellCheck={false}
            className="flex-1 min-w-0 text-base sm:text-xs bg-transparent outline-none text-slate-100 placeholder:text-slate-600 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={wsState !== 'open'}
            className="px-3 py-1 min-h-[44px] sm:min-h-0 shrink-0 rounded bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </form>
      )}
    </div>
  )
}
