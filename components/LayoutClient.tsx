'use client'

import { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
import TopNav from '@/components/TopNav'
import Footer from '@/components/Footer'
import type { SidebarItem } from '@/lib/sidebar'
import { usePathname } from 'next/navigation'

const Sidebar = dynamic(() => import('@/components/Sidebar'), { ssr: false })
const MobileNavDrawer = dynamic(() => import('@/components/MobileNavDrawer'), { ssr: false })
const CompactMobileTree = dynamic(() => import('@/components/CompactMobileTree'), { ssr: false })
const ScrollControls = dynamic(() => import('@/components/ScrollControls'), { ssr: false })

interface LayoutClientProps {
  children: React.ReactNode
  sidebarData: SidebarItem[]
}

export default function LayoutClient({ children, sidebarData }: LayoutClientProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const pathname = usePathname() || '/'
  const isDocsRoute = pathname.startsWith('/docs')

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem('academy-sidebar-collapsed')
      if (savedCollapsed !== null) {
        setIsCollapsed(savedCollapsed === 'true')
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('academy-sidebar-collapsed', String(isCollapsed))
    } catch {
      // ignore storage errors
    }
  }, [isCollapsed])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    const update = () => setIsDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const toggleSidebar = useCallback(() => {
    const desktopNow = typeof window !== 'undefined' ? window.innerWidth >= 1280 : isDesktop
    if (desktopNow) {
      setIsSidebarOpen((prev) => !prev)
    } else {
      setIsMobileOpen((prev) => !prev)
    }
  }, [isDesktop])

  useEffect(() => {
    const handler = () => toggleSidebar()
    window.addEventListener('academy:toggle-sidebar', handler)
    return () => window.removeEventListener('academy:toggle-sidebar', handler)
  }, [toggleSidebar])

  const closeSidebar = () => {
    setIsSidebarOpen(false)
    setIsMobileOpen(false)
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      <TopNav />
      <div className="flex flex-1">
        {isDocsRoute && (
          <Sidebar
            data={sidebarData}
            isOpen={isSidebarOpen}
            onClose={closeSidebar}
            isCollapsed={isCollapsed}
            onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          />
        )}
        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 min-w-0 outline-none ${isDocsRoute ? 'px-4 xl:px-8' : ''}`}
        >
          {children}
        </main>
      </div>
      <Footer />
      {isDocsRoute && (
        <MobileNavDrawer
          isOpen={isMobileOpen}
          onClose={() => setIsMobileOpen(false)}
          visibilityClassName="xl:hidden"
          contentClassName="bg-[var(--background)] text-[var(--foreground)]"
        >
          <CompactMobileTree open={isMobileOpen} onClose={() => setIsMobileOpen(false)} data={sidebarData} />
        </MobileNavDrawer>
      )}
      {isDocsRoute && <ScrollControls threshold={200} />}
    </div>
  )
}
