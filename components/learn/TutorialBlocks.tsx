import type { ReactNode } from 'react'
import { CheckCircle2, ListChecks } from 'lucide-react'

export function Prerequisites({ items, children }: { items?: string[]; children?: ReactNode }) {
  return (
    <aside
      aria-label="Prerequisites"
      className="not-prose my-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--primary)] mb-2.5">
        <ListChecks className="w-4 h-4" aria-hidden="true" />
        <span>Prerequisites</span>
      </div>
      {items && items.length > 0 ? (
        <ul className="space-y-1.5 text-sm text-[var(--foreground)]">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="text-[var(--primary)]" aria-hidden="true">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-sm text-[var(--foreground)]">{children}</div>
      )}
    </aside>
  )
}

export function Checkpoint({ title = 'Checkpoint', children }: { title?: string; children: ReactNode }) {
  return (
    <aside
      aria-label={title}
      className="not-prose my-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <div className="text-sm text-[var(--foreground)] leading-relaxed">{children}</div>
    </aside>
  )
}
