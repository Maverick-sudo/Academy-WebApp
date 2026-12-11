'use client'

import { useState } from 'react'
import { ThumbsUp, ThumbsDown, ExternalLink } from 'lucide-react'

interface PageFeedbackProps {
  pageTitle: string
  pagePath: string
}

export default function PageFeedback({ pageTitle, pagePath }: PageFeedbackProps) {
  const [vote, setVote] = useState<'yes' | 'no' | null>(null)

  const issueUrl = `https://github.com/Maverick-sudo/Academy-WebApp/issues/new?title=${encodeURIComponent(
    `Content feedback: ${pageTitle}`
  )}&body=${encodeURIComponent(`Page: ${pagePath}\n\nWhat was unclear, outdated, or missing?\n`)}`

  return (
    <div className="not-prose rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      {vote === null && (
        <>
          <p className="text-sm font-medium text-[var(--foreground)]">
            Was this page helpful?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVote('yes')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
              Yes
            </button>
            <button
              type="button"
              onClick={() => setVote('no')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
              Needs work
            </button>
          </div>
        </>
      )}

      {vote === 'yes' && (
        <p className="text-sm text-[var(--foreground)]">
          Thanks for the feedback — glad this helped.
        </p>
      )}

      {vote === 'no' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
          <p className="text-sm text-[var(--muted-foreground)]">
            Thanks — help us improve this page by noting what was unclear or outdated.
          </p>
          <a
            href={issueUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hover:opacity-90 transition-opacity"
          >
            Open GitHub issue
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  )
}
