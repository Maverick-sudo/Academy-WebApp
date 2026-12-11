'use client'

import { useEffect } from 'react'
import { recordRecentlyViewed, type SavedItemKind } from '@/lib/readingHistory'

interface RecentlyViewedTrackerProps {
  href: string
  title: string
  kind: SavedItemKind
  subject?: string
}

export default function RecentlyViewedTracker({
  href,
  title,
  kind,
  subject,
}: RecentlyViewedTrackerProps) {
  useEffect(() => {
    recordRecentlyViewed({ href, title, kind, subject })
  }, [href, title, kind, subject])

  return null
}
