'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  BookOpen,
  GraduationCap,
  Newspaper,
  FlaskConical,
  Terminal,
  Network,
  Code2,
  Folder,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SidebarItem, SidebarIconName } from '@/lib/sidebar'

const Tooltip = dynamic(() => import('@/components/ui/Tooltip'), { ssr: false })

function SidebarIcon({ name, className }: { name?: SidebarIconName; className?: string }) {
  const cls = cn('w-4 h-4 shrink-0', className)
  switch (name) {
    case 'compass':
      return <Compass className={cls} aria-hidden="true" />
    case 'book-open':
      return <BookOpen className={cls} aria-hidden="true" />
    case 'graduation-cap':
      return <GraduationCap className={cls} aria-hidden="true" />
    case 'newspaper':
      return <Newspaper className={cls} aria-hidden="true" />
    case 'flask':
      return <FlaskConical className={cls} aria-hidden="true" />
    case 'terminal':
      return <Terminal className={cls} aria-hidden="true" />
    case 'network':
      return <Network className={cls} aria-hidden="true" />
    case 'code':
      return <Code2 className={cls} aria-hidden="true" />
    case 'folder':
      return <Folder className={cls} aria-hidden="true" />
    case 'file-text':
      return <FileText className={cls} aria-hidden="true" />
    default:
      return null
  }
}

interface SidebarProps {
  data: SidebarItem[]
  isOpen: boolean
  onClose: () => void
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

export default function Sidebar({
  data,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set())
  const [isDesktop, setIsDesktop] = useState(false)
  const pathname = usePathname() || '/'

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1280px)')
    const updateIsDesktop = () => setIsDesktop(mediaQuery.matches)
    updateIsDesktop()
    mediaQuery.addEventListener('change', updateIsDesktop)
    return () => mediaQuery.removeEventListener('change', updateIsDesktop)
  }, [])

  const isCollapsedDesktop = isCollapsed && isDesktop

  const toggleSection = useCallback(
    (sectionId: string) => {
      if (isCollapsedDesktop) return
      setExpandedSections((prev) => {
        const next = new Set(prev)
        if (next.has(sectionId)) next.delete(sectionId)
        else next.add(sectionId)
        return next
      })
    },
    [isCollapsedDesktop]
  )

  const activeSectionId = useMemo(() => {
    if (!pathname.startsWith('/docs/')) return 'study-notes'
    const repoSlug = pathname.split('/')[2]
    return repoSlug ? repoSlug.toLowerCase() : 'study-notes'
  }, [pathname])

  const getIsExpanded = useCallback((id: string) => expandedSections.has(id), [expandedSections])

  useEffect(() => {
    if (!isCollapsedDesktop && activeSectionId) {
      setExpandedSections((prev) => {
        const next = new Set(prev)
        next.add(activeSectionId)
        return next
      })
    }
  }, [activeSectionId, isCollapsedDesktop])

  return (
    <aside
      aria-label="Documentation sidebar"
      className={cn(
        'hidden xl:flex xl:flex-col xl:sticky top-16 h-[calc(100vh-4rem)] shrink-0',
        'bg-[var(--sidebar)] border-r border-[var(--sidebar-border)]',
        'transition-[width] duration-150 ease-in-out',
        isCollapsedDesktop ? 'xl:w-16 px-1.5' : 'xl:w-72 px-3'
      )}
    >
      <nav aria-label="Documentation sections" className="flex-1 overflow-y-auto py-4 space-y-1">
        {data.map((section) => (
          <SidebarSection
            key={section.id}
            section={section}
            pathname={pathname}
            isExpanded={getIsExpanded(section.id)}
            getIsExpanded={getIsExpanded}
            toggleSection={toggleSection}
            depth={0}
            isCollapsed={isCollapsedDesktop}
            onClose={onClose}
            isDesktop={isDesktop}
          />
        ))}
      </nav>

      <div className="border-t border-[var(--sidebar-border)] py-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          className={cn(
            'flex items-center gap-2 rounded-lg min-h-[40px] transition-colors w-full',
            'hover:bg-[var(--sidebar-accent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            isCollapsedDesktop ? 'justify-center px-2' : 'px-3'
          )}
          aria-label={isCollapsedDesktop ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsedDesktop ? (
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span className="text-xs font-medium">Collapse sidebar</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}

interface SidebarSectionProps {
  section: SidebarItem
  pathname: string
  isExpanded: boolean
  getIsExpanded: (id: string) => boolean
  toggleSection: (id: string) => void
  depth: number
  isCollapsed: boolean
  onClose?: () => void
  isDesktop?: boolean
}

function SidebarSection({
  section,
  pathname,
  isExpanded,
  getIsExpanded,
  toggleSection,
  depth,
  isCollapsed,
  onClose,
  isDesktop,
}: SidebarSectionProps) {
  const isActive = Boolean(section.href && pathname === section.href)
  const hasChildren = Boolean(section.items && section.items.length > 0)

  const depthPadding = (level: number) => {
    const map: Record<number, string> = {
      0: 'pl-3',
      1: 'pl-6',
      2: 'pl-9',
      3: 'pl-11',
    }
    return map[level] ?? 'pl-12'
  }

  if (!hasChildren && section.href) {
    const linkEl = (
      <Link
        href={section.href}
        onClick={() => {
          if (!isDesktop && onClose) onClose()
        }}
        prefetch={depth > 0 ? false : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2.5 rounded-lg py-2 pr-3 text-sm transition-colors',
          isCollapsed ? 'justify-center px-2' : depthPadding(depth),
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-medium'
            : 'text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-accent)]'
        )}
      >
        <SidebarIcon name={section.icon} />
        {!isCollapsed && <span className="truncate">{section.label}</span>}
      </Link>
    )

    if (isCollapsed && depth === 0) {
      return (
        <Tooltip content={section.label} position="right">
          {linkEl}
        </Tooltip>
      )
    }
    return linkEl
  }

  const buttonEl = (
    <button
      type="button"
      onClick={() => toggleSection(section.id)}
      aria-expanded={isExpanded}
      className={cn(
        'flex items-center justify-between w-full rounded-lg py-2 pr-3 text-sm font-medium transition-colors',
        'text-[var(--foreground)] hover:bg-[var(--sidebar-accent)]',
        isCollapsed ? 'justify-center px-2' : depthPadding(depth)
      )}
    >
      <span className={cn('flex items-center gap-2.5 min-w-0', isCollapsed ? '' : 'flex-1')}>
        <SidebarIcon name={section.icon} />
        {!isCollapsed && <span className="truncate">{section.label}</span>}
      </span>
      {!isCollapsed && (
        <ChevronRight
          className={cn('w-4 h-4 shrink-0 text-[var(--muted-foreground)] transition-transform', isExpanded && 'rotate-90')}
          aria-hidden="true"
        />
      )}
    </button>
  )

  return (
    <div>
      {isCollapsed && depth === 0 ? (
        <Tooltip content={section.label} position="right">
          {buttonEl}
        </Tooltip>
      ) : (
        buttonEl
      )}
      {!isCollapsed && isExpanded && hasChildren && section.items && (
        <div className="mt-0.5 space-y-0.5">
          {section.items.map((item) => (
            <SidebarSection
              key={item.id}
              section={item}
              pathname={pathname}
              isExpanded={getIsExpanded(item.id)}
              getIsExpanded={getIsExpanded}
              toggleSection={toggleSection}
              depth={depth + 1}
              isCollapsed={isCollapsed}
              onClose={onClose}
              isDesktop={isDesktop}
            />
          ))}
        </div>
      )}
    </div>
  )
}
