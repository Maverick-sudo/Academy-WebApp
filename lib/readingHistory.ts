'use client'

import { useSyncExternalStore } from 'react'

export type SavedItemKind = 'doc' | 'course' | 'chapter' | 'project' | 'publication'

export interface SavedItem {
  href: string
  title: string
  kind: SavedItemKind
  subject?: string
  timestamp: number
}

const BOOKMARKS_KEY = 'academy-bookmarks-v1'
const RECENT_KEY = 'academy-recently-viewed-v1'
const SYNC_EVENT = 'academy:reading-state-changed'
const MAX_RECENT = 8

const EMPTY_LIST: SavedItem[] = []

let bookmarksCacheRaw: string | null = null
let bookmarksCacheParsed: SavedItem[] = EMPTY_LIST
let recentCacheRaw: string | null = null
let recentCacheParsed: SavedItem[] = EMPTY_LIST

function safeRead(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeWrite(key: string, value: SavedItem[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    window.dispatchEvent(new CustomEvent(SYNC_EVENT))
  } catch {
    // ignore storage quota/privacy errors
  }
}

function parseList(raw: string | null): SavedItem[] {
  if (!raw) return EMPTY_LIST
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return EMPTY_LIST
    return parsed.filter(
      (item): item is SavedItem =>
        Boolean(item && typeof item.href === 'string' && typeof item.title === 'string')
    )
  } catch {
    return EMPTY_LIST
  }
}

export function getBookmarksSnapshot(): SavedItem[] {
  const raw = safeRead(BOOKMARKS_KEY)
  if (raw !== bookmarksCacheRaw) {
    bookmarksCacheRaw = raw
    bookmarksCacheParsed = parseList(raw)
  }
  return bookmarksCacheParsed
}

export function getRecentSnapshot(): SavedItem[] {
  const raw = safeRead(RECENT_KEY)
  if (raw !== recentCacheRaw) {
    recentCacheRaw = raw
    recentCacheParsed = parseList(raw)
  }
  return recentCacheParsed
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onChange = () => callback()
  window.addEventListener(SYNC_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(SYNC_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function toggleBookmark(item: Omit<SavedItem, 'timestamp'>): boolean {
  const current = getBookmarksSnapshot()
  const exists = current.some((entry) => entry.href === item.href)
  const next = exists
    ? current.filter((entry) => entry.href !== item.href)
    : [{ ...item, timestamp: Date.now() }, ...current]
  safeWrite(BOOKMARKS_KEY, next)
  return !exists
}

export function recordRecentlyViewed(item: Omit<SavedItem, 'timestamp'>): void {
  const current = getRecentSnapshot()
  const filtered = current.filter((entry) => entry.href !== item.href)
  const next = [{ ...item, timestamp: Date.now() }, ...filtered].slice(0, MAX_RECENT)
  safeWrite(RECENT_KEY, next)
}

export function clearRecentlyViewed(): void {
  safeWrite(RECENT_KEY, [])
}

export function useBookmarks(): SavedItem[] {
  return useSyncExternalStore(subscribe, getBookmarksSnapshot, () => EMPTY_LIST)
}

export function useRecentlyViewed(): SavedItem[] {
  return useSyncExternalStore(subscribe, getRecentSnapshot, () => EMPTY_LIST)
}
