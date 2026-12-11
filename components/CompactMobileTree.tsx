'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import type { SidebarItem } from '@/lib/sidebar'

interface CompactMobileTreeProps {
  open: boolean
  onClose: () => void
  data: SidebarItem[]
}

export default function CompactMobileTree({ open, onClose, data }: CompactMobileTreeProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set())
  const pathname = usePathname() || '/'

  const topLevelExpandableIds = useMemo(() => {
    return data.filter((item) => item.items && item.items.length > 0).map((item) => item.id)
  }, [data])

  useEffect(() => {
    if (!open) {
      setExpandedSections(new Set())
      return
    }
    setExpandedSections(new Set(topLevelExpandableIds.slice(0, 1)))
  }, [open, topLevelExpandableIds])

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const renderItems = (items: SidebarItem[], depth = 0) => (
    <ul className={`space-y-1${depth > 0 ? ' pl-3 border-l border-[var(--border)] ml-2' : ''}`}>
      {items.map((item) => {
        const hasChildren = Boolean(item.items && item.items.length > 0)
        const isOpen = expandedSections.has(item.id)
        const isActive = Boolean(item.href && pathname === item.href)

        if (hasChildren) {
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => toggleSection(item.id)}
                className="flex w-full min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                aria-expanded={isOpen}
                aria-controls={`mobile-section-${item.id}`}
              >
                <span className="truncate">{item.label}</span>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-transform ${isOpen ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div id={`mobile-section-${item.id}`} className={isOpen ? 'block mt-1' : 'hidden'}>
                {renderItems(item.items || [], depth + 1)}
              </div>
            </li>
          )
        }

        if (item.href) {
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={onClose}
                prefetch={depth > 0 ? false : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-medium'
                    : 'text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          )
        }

        return (
          <li key={item.id}>
            <span className="block px-3 py-2 text-sm text-[var(--muted-foreground)]">
              {item.label}
            </span>
          </li>
        )
      })}
    </ul>
  )

  return (
    <nav aria-label="Mobile documentation navigation" className="space-y-2">
      {renderItems(data, 0)}
    </nav>
  )
}
