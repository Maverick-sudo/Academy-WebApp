'use client'

import { isValidElement, type ReactNode } from 'react'
import CodeCopyButton from './CodeCopyButton'

interface CodeBlockProps {
  children: ReactNode
  className?: string
  showLineNumbers?: boolean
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

export default function CodeBlock({ children, className }: CodeBlockProps) {
  const codeText = extractText(children).replace(/\n$/, '')
  const language = extractLanguage(children, className)

  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)] text-[var(--code-fg)]">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-black/20">
        <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          {language || 'code'}
        </span>
        <CodeCopyButton code={codeText} />
      </div>
      <pre className={`overflow-x-auto p-4 text-sm leading-relaxed font-mono-code ${className || ''}`}>
        {children}
      </pre>
    </div>
  )
}
