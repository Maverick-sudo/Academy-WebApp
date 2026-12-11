'use client'

import { useState } from 'react'
import { Download, Eye, EyeOff, FileCode2, Copy, Check } from 'lucide-react'
import type { LabCompanionFile } from '@/lib/labs'

interface LabFilesPanelProps {
  title?: string
  files: LabCompanionFile[]
}

export default function LabFilesPanel({
  title = 'Lab Files, Templates & Scripts',
  files,
}: LabFilesPanelProps) {
  const [openFile, setOpenFile] = useState<string | null>(null)
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState<string | null>(null)
  const [copiedHref, setCopiedHref] = useState<string | null>(null)

  if (!files || files.length === 0) return null

  const togglePreview = async (file: LabCompanionFile) => {
    if (openFile === file.href) {
      setOpenFile(null)
      return
    }
    setOpenFile(file.href)
    if (previews[file.href] !== undefined) return

    setLoading(file.href)
    try {
      const res = await fetch(file.href)
      const text = res.ok ? await res.text() : `Failed to load ${file.name} (${res.status})`
      setPreviews((prev) => ({ ...prev, [file.href]: text }))
    } catch {
      setPreviews((prev) => ({ ...prev, [file.href]: `Unable to preview ${file.name}.` }))
    } finally {
      setLoading(null)
    }
  }

  const copyPreview = async (href: string) => {
    const content = previews[href]
    if (!content) return
    try {
      await navigator.clipboard.writeText(content)
      setCopiedHref(href)
      setTimeout(() => setCopiedHref(null), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <section
      aria-label={title}
      className="not-prose my-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border)]">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
          <FileCode2 className="w-4 h-4" aria-hidden="true" />
          <span>{title}</span>
        </div>
        <span className="text-xs text-[var(--muted-foreground)]">
          {files.length} {files.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      <ul className="divide-y divide-[var(--border)]">
        {files.map((file) => {
          const isOpen = openFile === file.href
          const previewText = previews[file.href]
          return (
            <li key={file.href} className="px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-mono-code font-medium text-[var(--foreground)] truncate">
                    {file.name}
                  </div>
                  {file.description && (
                    <div className="text-xs text-[var(--muted-foreground)] mt-0.5">
                      {file.description}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePreview(file)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors"
                  >
                    {isOpen ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Preview
                      </>
                    )}
                  </button>

                  <a
                    href={file.href}
                    download
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hover:opacity-90 transition-opacity"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download
                  </a>
                </div>
              </div>

              {isOpen && (
                <div className="mt-3 rounded-lg border border-slate-800 bg-[var(--code-bg)] text-[var(--code-fg)] overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-black/25 text-[11px] font-mono text-slate-400">
                    <span>{file.name}</span>
                    {previewText && (
                      <button
                        type="button"
                        onClick={() => copyPreview(file.href)}
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                      >
                        {copiedHref === file.href ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <pre className="max-h-96 overflow-auto p-3.5 text-xs font-mono-code leading-relaxed">
                    {loading === file.href ? 'Loading file…' : previewText}
                  </pre>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
