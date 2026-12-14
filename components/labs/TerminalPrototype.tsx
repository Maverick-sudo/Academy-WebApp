'use client'

import { useState, useRef, useEffect } from 'react'
import { Terminal, CheckCircle2, RotateCcw } from 'lucide-react'
import { markLabCheckpoint, useLabProgress } from '@/lib/labProgress'

interface TerminalEntry {
  command: string
  output: string
  isError?: boolean
}

const PRESET_COMMANDS = [
  'ip addr',
  'ping 192.168.20.20',
  'tcpdump -i eth0 tcp',
  'show ip ospf neighbor',
  'ss -tulpn',
  'help',
]

function executeCommand(raw: string): { output: string; isError?: boolean; clear?: boolean; checkpoint?: boolean } {
  const cmd = raw.trim().toLowerCase()
  if (!cmd) return { output: '' }

  if (cmd === 'clear') return { output: '', clear: true }

  if (cmd === 'help') {
    return {
      output: [
        'Available diagnostic commands (Browser Simulator):',
        '  ip addr                 Inspect Linux interfaces and IPv4 addresses',
        '  ip route                Show kernel routing table',
        '  ping 192.168.20.20      Send ICMP echo requests to PC2',
        '  traceroute 192.168.20.20 Trace L3 hops through Router1',
        '  tcpdump -i eth0 tcp     Capture TCP 3-way handshake packets',
        '  ss -tulpn               List listening TCP/UDP sockets',
        '  show ip interface brief Inspect Router1 interface status (Cisco IOS)',
        '  show ip ospf neighbor   Inspect OSPF adjacencies on Router1',
        '  clear                   Clear terminal output',
      ].join('\n'),
    }
  }

  if (cmd === 'ip addr' || cmd === 'ip a' || cmd === 'ifconfig') {
    return {
      output: [
        '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN',
        '    inet 127.0.0.1/8 scope host lo',
        '2: eth0@if9: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP',
        '    link/ether 02:42:ac:11:00:0a brd ff:ff:ff:ff:ff:ff',
        '    inet 192.168.10.10/24 brd 192.168.10.255 scope global eth0',
      ].join('\n'),
    }
  }

  if (cmd === 'ip route' || cmd === 'route -n') {
    return {
      output: [
        'default via 192.168.10.1 dev eth0 proto static metric 100',
        '192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.10',
      ].join('\n'),
    }
  }

  if (cmd.startsWith('ping ')) {
    const target = raw.trim().slice(5).trim()
    return {
      output: [
        `PING ${target} (${target}) 56(84) bytes of data.`,
        `64 bytes from ${target}: icmp_seq=1 ttl=63 time=1.42 ms`,
        `64 bytes from ${target}: icmp_seq=2 ttl=63 time=1.38 ms`,
        `64 bytes from ${target}: icmp_seq=3 ttl=63 time=1.41 ms`,
        `--- ${target} ping statistics ---`,
        '3 packets transmitted, 3 received, 0% packet loss, time 2003ms',
      ].join('\n'),
    }
  }

  if (cmd.startsWith('traceroute ')) {
    const target = raw.trim().slice(11).trim()
    return {
      output: [
        `traceroute to ${target} (${target}), 30 hops max, 60 byte packets`,
        ' 1  router1.lab (192.168.10.1)  0.612 ms  0.541 ms  0.498 ms',
        ` 2  pc2.lab (${target})        1.418 ms  1.384 ms  1.362 ms`,
      ].join('\n'),
    }
  }

  if (cmd.startsWith('tcpdump')) {
    return {
      checkpoint: true,
      output: [
        'listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes',
        '01:24:10.112041 IP 192.168.10.10.51422 > 192.168.20.20.443: Flags [S], seq 20481024, win 64240, options [mss 1460], length 0',
        '01:24:10.113290 IP 192.168.20.20.443 > 192.168.10.10.51422: Flags [S.], seq 98120411, ack 20481025, win 65160, length 0',
        '01:24:10.113405 IP 192.168.10.10.51422 > 192.168.20.20.443: Flags [.], ack 1, win 502, length 0',
        '3 packets captured (TCP three-way handshake complete)',
      ].join('\n'),
    }
  }

  if (cmd.startsWith('ss ')) {
    return {
      output: [
        'Netid  State   Recv-Q  Send-Q   Local Address:Port   Peer Address:Port  Process',
        'tcp    LISTEN  0       128      0.0.0.0:22           0.0.0.0:*          users:(("sshd",pid=412))',
        'tcp    LISTEN  0       511      0.0.0.0:443          0.0.0.0:*          users:(("nginx",pid=604))',
      ].join('\n'),
    }
  }

  if (cmd === 'show ip interface brief' || cmd === 'sh ip int br') {
    return {
      output: [
        'Interface              IP-Address      OK? Method Status                Protocol',
        'GigabitEthernet0/0     192.168.10.1    YES manual up                    up',
        'GigabitEthernet0/1     192.168.20.1    YES manual up                    up',
        'Loopback0              10.0.0.1        YES manual up                    up',
      ].join('\n'),
    }
  }

  if (cmd === 'show ip ospf neighbor' || cmd === 'sh ip ospf nei') {
    return {
      checkpoint: true,
      output: [
        'Neighbor ID     Pri   State           Dead Time   Address         Interface',
        '10.0.0.2          1   FULL/DR         00:00:36    10.12.0.2       GigabitEthernet0/2',
        '10.0.0.3          1   FULL/BDR        00:00:34    10.13.0.3       GigabitEthernet0/3',
      ].join('\n'),
    }
  }

  return {
    isError: true,
    output: `bash: ${raw.trim().split(/\s+/)[0]}: command not supported in prototype. Type "help" for available commands.`,
  }
}

export default function TerminalPrototype() {
  const [entries, setEntries] = useState<TerminalEntry[]>([
    {
      command: 'welcome',
      output:
        'Academy Browser Terminal Prototype (pc1@lab-net01). Type "help" or click a preset command below.',
    },
  ])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const outputRef = useRef<HTMLDivElement>(null)
  const progress = useLabProgress()
  const completed = Boolean(progress['terminal-diagnostics'])

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [entries])

  const runCmd = (cmdText: string) => {
    const trimmed = cmdText.trim()
    if (!trimmed) return
    const res = executeCommand(trimmed)
    if (res.clear) {
      setEntries([])
    } else {
      setEntries((prev) => [...prev, { command: trimmed, output: res.output, isError: res.isError }])
    }
    if (res.checkpoint) {
      markLabCheckpoint('terminal-diagnostics', 'Run Packet Capture or OSPF Neighbor Inspection', true)
    }
    setHistory((prev) => [trimmed, ...prev.slice(0, 29)])
    setHistoryIdx(-1)
    setInput('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    runCmd(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault()
      const nextIdx = Math.min(historyIdx + 1, history.length - 1)
      setHistoryIdx(nextIdx)
      setInput(history[nextIdx])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIdx <= 0) {
        setHistoryIdx(-1)
        setInput('')
      } else {
        const nextIdx = historyIdx - 1
        setHistoryIdx(nextIdx)
        setInput(history[nextIdx])
      }
    }
  }

  return (
    <div
      data-surface="instrument"
      className="rounded-2xl border border-slate-800 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-slate-900/80">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          <span className="text-xs font-mono font-semibold text-slate-100">
            pc1@lab-net01:~
          </span>
          <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-mono text-amber-300">
            Browser Simulator
          </span>
        </div>

        <div className="flex items-center gap-2">
          {completed && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Diagnostics verified
            </span>
          )}
          <button
            type="button"
            onClick={() => setEntries([])}
            aria-label="Clear terminal"
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[44px] sm:min-h-0 rounded border border-slate-700 text-xs text-slate-300 hover:border-slate-500"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      {/* Quick-run presets */}
      <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-slate-800 bg-slate-950/60 text-[11px] font-mono">
        <span className="text-slate-500 mr-1">Try:</span>
        {PRESET_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => runCmd(cmd)}
            className="px-2 py-1 min-h-[44px] sm:min-h-0 rounded border border-slate-800 bg-slate-900 text-slate-300 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Output area */}
      <div
        ref={outputRef}
        className="h-72 overflow-y-auto px-5 py-4 font-mono text-xs space-y-3 bg-[#080b10]"
      >
        {entries.map((entry, idx) => (
          <div key={idx} className="space-y-1">
            {entry.command !== 'welcome' && (
              <div className="text-emerald-400">
                <span className="text-slate-500">pc1@lab-net01:~$ </span>
                {entry.command}
              </div>
            )}
            <pre
              className={`whitespace-pre-wrap leading-relaxed ${
                entry.isError ? 'text-red-400' : 'text-slate-200'
              }`}
            >
              {entry.output}
            </pre>
          </div>
        ))}
      </div>

      {/* Prompt input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 px-3 sm:px-5 py-3 border-t border-slate-800 bg-slate-950 font-mono text-xs"
      >
        <label htmlFor="lab-terminal-input" className="text-emerald-400 shrink-0 text-[11px] sm:text-xs">
          pc1@lab-net01:~$
        </label>
        <input
          id="lab-terminal-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a command (e.g. tcpdump -i eth0 tcp)…"
          autoComplete="off"
          spellCheck={false}
          className="flex-1 min-w-0 text-base sm:text-xs bg-transparent outline-none text-slate-100 placeholder:text-slate-600"
        />
        <button
          type="submit"
          className="px-3 py-1 min-h-[44px] sm:min-h-0 shrink-0 rounded bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 transition-colors"
        >
          Run
        </button>
      </form>
    </div>
  )
}
