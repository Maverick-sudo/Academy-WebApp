'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, PanelLeft } from 'lucide-react'
import { ThemeToggle } from './ThemeProvider'
import SearchErrorBoundary from './SearchErrorBoundary'
import SearchLauncher from './SearchLauncher'

const NAV_ITEMS = [
  { label: 'Explore', href: '/', match: (p: string) => p === '/' },
  { label: 'Docs', href: '/docs/study-notes', match: (p: string) => p.startsWith('/docs') },
  { label: 'Publications', href: '/publications', match: (p: string) => p.startsWith('/publications') },
  { label: 'Paths', href: '/learn', match: (p: string) => p.startsWith('/learn') },
  { label: 'Labs', href: '/labs', match: (p: string) => p.startsWith('/labs') },
  { label: 'About', href: '/about', match: (p: string) => p.startsWith('/about') },
]

export default function TopNav() {
  const pathname = usePathname() || '/'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isDocsRoute = pathname.startsWith('/docs')

  const openDocsSidebar = () => {
    window.dispatchEvent(new CustomEvent('academy:toggle-sidebar'))
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--background)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        {/* Left: Docs sidebar button (mobile on /docs) + Brand */}
        <div className="flex items-center gap-2 min-w-0">
          {isDocsRoute && (
            <button
              type="button"
              onClick={openDocsSidebar}
              aria-label="Toggle documentation sidebar"
              className="xl:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              <PanelLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg py-1.5 pr-2 font-semibold tracking-tight text-[var(--foreground)] hover:opacity-90 transition-opacity"
          >
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold font-mono-code"
              aria-hidden="true"
            >
              A
            </span>
            <span className="text-base font-semibold">Academy</span>
          </Link>
        </div>

        {/* Center: Primary desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Right: Search + Theme + Mobile Menu */}
        <div className="flex items-center gap-1.5 shrink-0">
          <SearchErrorBoundary>
            <SearchLauncher />
          </SearchErrorBoundary>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[var(--border)] bg-[var(--background)] px-4 py-3"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--foreground)] hover:bg-[var(--muted)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
    </header>
  )
}
