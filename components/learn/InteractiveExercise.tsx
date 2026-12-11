'use client'

import { useState } from 'react'
import { CheckCircle2, Circle, HelpCircle, Terminal, ChevronDown, ChevronUp } from 'lucide-react'
import { markLabCheckpoint, useLabProgress } from '@/lib/labProgress'

export interface ExerciseStep {
  instruction: string
  command?: string
  expectedOutput?: string
  troubleshooting?: string
}

interface InteractiveExerciseProps {
  id: string
  title: string
  objective: string
  steps: ExerciseStep[]
  verificationPrompt?: string
  expectedAnswer?: string
}

export default function InteractiveExercise({
  id,
  title,
  objective,
  steps,
  verificationPrompt,
  expectedAnswer,
}: InteractiveExerciseProps) {
  const progress = useLabProgress()
  const isCompleted = Boolean(progress[id])
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})
  const [openTrouble, setOpenTrouble] = useState<Record<number, boolean>>({})
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null)

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => ({ ...prev, [index]: !prev[index] }))
  }

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault()
    if (!expectedAnswer) {
      markLabCheckpoint(id, title, !isCompleted)
      return
    }
    const normalizedInput = answer.trim().toLowerCase()
    const normalizedExpected = expectedAnswer.trim().toLowerCase()
    if (normalizedInput === normalizedExpected) {
      setFeedback('correct')
      markLabCheckpoint(id, title, true)
    } else {
      setFeedback('incorrect')
    }
  }

  return (
    <section
      aria-label={`Guided exercise: ${title}`}
      className="not-prose my-6 rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)] bg-[var(--surface)]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--primary)]">
            Guided Exercise
          </div>
          <h3 className="text-base font-semibold text-[var(--foreground)] mt-0.5">{title}</h3>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">{objective}</p>
        </div>

        <button
          type="button"
          onClick={() => markLabCheckpoint(id, title, !isCompleted)}
          aria-pressed={isCompleted}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            isCompleted
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
          }`}
        >
          {isCompleted ? (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Circle className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isCompleted ? 'Completed' : 'Mark complete'}
        </button>
      </div>

      <ol className="divide-y divide-[var(--border)]">
        {steps.map((step, idx) => {
          const done = Boolean(checkedSteps[idx])
          const troubleOpen = Boolean(openTrouble[idx])
          return (
            <li key={idx} className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(idx)}
                  aria-pressed={done}
                  aria-label={`Toggle step ${idx + 1}`}
                  className="mt-0.5 shrink-0 text-[var(--primary)]"
                >
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Circle className="w-5 h-5 text-[var(--muted-foreground)]" aria-hidden="true" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${done ? 'line-through text-[var(--muted-foreground)]' : 'text-[var(--foreground)]'}`}>
                    {idx + 1}. {step.instruction}
                  </div>
                  {step.command && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-[var(--code-bg)] text-[var(--code-fg)] px-3 py-2 font-mono-code text-xs overflow-x-auto">
                      <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      <code>{step.command}</code>
                    </div>
                  )}
                  {step.expectedOutput && (
                    <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
                      <span className="font-semibold text-[var(--muted-foreground)] uppercase tracking-wider text-[10px] block mb-1">
                        Expected output
                      </span>
                      <pre className="font-mono-code text-[var(--foreground)] whitespace-pre-wrap">
                        {step.expectedOutput}
                      </pre>
                    </div>
                  )}
                  {step.troubleshooting && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => setOpenTrouble((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)]"
                      >
                        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Troubleshooting</span>
                        {troubleOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      {troubleOpen && (
                        <p className="mt-1.5 text-xs text-[var(--muted-foreground)] bg-[var(--surface)] rounded-lg p-2.5 border border-[var(--border)]">
                          {step.troubleshooting}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      {verificationPrompt && expectedAnswer && (
        <form
          onSubmit={handleVerify}
          className="px-5 py-4 border-t border-[var(--border)] bg-[var(--surface)] space-y-2.5"
        >
          <label htmlFor={`verify-${id}`} className="block text-xs font-semibold text-[var(--foreground)]">
            Checkpoint verification: {verificationPrompt}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id={`verify-${id}`}
              type="text"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value)
                setFeedback(null)
              }}
              placeholder="Enter your answer…"
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] font-mono-code"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Verify
            </button>
          </div>
          {feedback === 'correct' && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Verified — checkpoint marked complete.
            </p>
          )}
          {feedback === 'incorrect' && (
            <p className="text-xs font-medium text-[var(--destructive)]">
              Not quite — double-check the command output above and try again.
            </p>
          )}
        </form>
      )}
    </section>
  )
}
