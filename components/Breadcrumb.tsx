'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp, ChevronRight } from 'lucide-react'
import { formatDisplayTitle } from '@/lib/title'

interface BreadcrumbProps {
  slug: string[]
}

export default function Breadcrumb({ slug }: BreadcrumbProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  const breadcrumbs = [
    { label: 'Explore', href: '/' },
    ...slug.map((part, index) => ({
      label: formatDisplayTitle(part),
      href: `/docs/${slug.slice(0, index + 1).join('/')}`,
    })),
  ]

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 border border-[var(--border)] bg-[var(--surface)]">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-sm min-w-0"
        >
          {isCollapsed ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--muted-foreground)]">…</span>
              <span className="font-medium text-[var(--foreground)] truncate">
                {breadcrumbs[breadcrumbs.length - 1].label}
              </span>
            </div>
          ) : (
            breadcrumbs.map((crumb, index) => (
              <div key={crumb.href} className="flex items-center min-w-0">
                {index > 0 && (
                  <ChevronRight
                    className="w-3.5 h-3.5 mx-1 shrink-0 text-[var(--muted-foreground)]"
                    aria-hidden="true"
                  />
                )}
                {index === breadcrumbs.length - 1 ? (
                  <span className="font-medium text-[var(--foreground)] truncate">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="inline-flex items-center min-h-[44px] text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors truncate hover:underline"
                  >
                    {crumb.label}
                  </Link>
                )}
              </div>
            ))
          )}
        </nav>

        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="shrink-0 inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          aria-label={isCollapsed ? 'Expand breadcrumb' : 'Collapse breadcrumb'}
        >
          {isCollapsed ? (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  )
}
