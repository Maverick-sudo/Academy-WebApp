'use client'

import { CheckCircle2, Circle } from 'lucide-react'
import { markLabCheckpoint, useLabProgress } from '@/lib/labProgress'

interface LabCheckpointToggleProps {
  id: string
  title: string
}

export default function LabCheckpointToggle({ id, title }: LabCheckpointToggleProps) {
  const progress = useLabProgress()
  const completed = Boolean(progress[id])

  return (
    <button
      type="button"
      onClick={() => markLabCheckpoint(id, title, !completed)}
      aria-pressed={completed}
      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
        completed
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
          : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
      }`}
    >
      {completed ? (
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
      ) : (
        <Circle className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      <span>{completed ? 'Lab completed' : 'Mark complete'}</span>
    </button>
  )
}
