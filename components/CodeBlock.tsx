'use client'

import { isValidElement, useState, type ReactNode } from 'react'
import { Hash } from 'lucide-react'
import CodeCopyButton from './CodeCopyButton'

interface CodeBlockProps {
  children: ReactNode
  className?: string
  title?: string
  defaultLineNumbers?: boolean
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ''
}

function extractLanguage(node: ReactNode, fallbackClass?: string): string | null {
  const matchFromClass = (cls?: string) => {
    if (!cls) return null
    const m = cls.match(/language-([\w+-]+)/)
    return m ? m[1] : null
  }
  if (isValidElement<{ className?: string }>(node)) {
    const found = matchFromClass(node.props.className)
    if (found) return found
  }
  return matchFromClass(fallbackClass)
}

export default function CodeBlock({
  children,
  className,
  title,
  defaultLineNumbers = false,
}: CodeBlockProps) {
  const [showLines, setShowLines] = useState(defaultLineNumbers)
  const codeText = extractText(children).replace(/\n$/, '')
  const language = extractLanguage(children, className)
  const lines = codeText.split('\n')
  const isMultiline = lines.length >= 3

  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)] text-[var(--code-fg)]">
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-800 bg-black/25">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            {language || 'code'}
          </span>
          {title && (
            <span className="text-xs font-mono text-slate-300 truncate border-l border-slate-700 pl-2">
              {title}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isMultiline && (
            <button
              type="button"
              onClick={() => setShowLines((prev) => !prev)}
              aria-pressed={showLines}
              aria-label={showLines ? 'Hide line numbers' : 'Show line numbers'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                showLines
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Hash className="w-3 h-3" aria-hidden="true" />
              <span className="hidden sm:inline">Lines</span>
            </button>
          )}
          <CodeCopyButton code={codeText} />
        </div>
      </div>

      {showLines ? (
        <div className="overflow-x-auto p-4 text-sm leading-relaxed font-mono-code">
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, i) => (
                <tr key={i} className="border-0">
                  <td
                    aria-hidden="true"
                    className="select-none pr-4 text-right text-xs text-slate-500 align-top w-8 border-0 p-0"
                  >
                    {i + 1}
                  </td>
                  <td className="whitespace-pre text-slate-100 border-0 p-0">
                    {line || ' '}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <pre className={`overflow-x-auto p-4 text-sm leading-relaxed font-mono-code ${className || ''}`}>
          {children}
        </pre>
      )}
    </div>
  )
}
