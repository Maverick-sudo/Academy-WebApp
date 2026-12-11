'use client'

import { useSyncExternalStore } from 'react'

export interface LabCheckpointRecord {
  id: string
  title: string
  completedAt: number
}

const LAB_PROGRESS_KEY = 'academy-lab-progress-v1'
const LAB_SYNC_EVENT = 'academy:lab-progress-changed'
const EMPTY_RECORD: Record<string, LabCheckpointRecord> = {}

let cachedRaw: string | null = null
let cachedParsed: Record<string, LabCheckpointRecord> = EMPTY_RECORD

function readRaw(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(LAB_PROGRESS_KEY)
  } catch {
    return null
  }
}

export function getLabProgressSnapshot(): Record<string, LabCheckpointRecord> {
  const raw = readRaw()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    if (!raw) {
      cachedParsed = EMPTY_RECORD
    } else {
      try {
        const parsed = JSON.parse(raw)
        cachedParsed = parsed && typeof parsed === 'object' ? parsed : EMPTY_RECORD
      } catch {
        cachedParsed = EMPTY_RECORD
      }
    }
  }
  return cachedParsed
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onChange = () => callback()
  window.addEventListener(LAB_SYNC_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(LAB_SYNC_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function markLabCheckpoint(id: string, title: string, completed = true): void {
  if (typeof window === 'undefined') return
  const current = { ...getLabProgressSnapshot() }
  if (completed) {
    current[id] = { id, title, completedAt: Date.now() }
  } else {
    delete current[id]
  }
  try {
    window.localStorage.setItem(LAB_PROGRESS_KEY, JSON.stringify(current))
    window.dispatchEvent(new CustomEvent(LAB_SYNC_EVENT))
  } catch {
    // ignore storage errors
  }
}

export function useLabProgress(): Record<string, LabCheckpointRecord> {
  return useSyncExternalStore(subscribe, getLabProgressSnapshot, () => EMPTY_RECORD)
}

export function readAllCourseCompletionCounts(): {
  totalCompletedChapters: number
  startedCourses: number
  byCourse: Record<string, number>
} {
  if (typeof window === 'undefined') {
    return { totalCompletedChapters: 0, startedCourses: 0, byCourse: {} }
  }
  const byCourse: Record<string, number> = {}
  let totalCompletedChapters = 0
  let startedCourses = 0

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)
      if (!key || !key.startsWith('learn_progress_')) continue
      const courseSlug = key.replace('learn_progress_', '')
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      const count = Array.isArray(parsed?.completed) ? parsed.completed.length : 0
      if (count > 0) {
        byCourse[courseSlug] = count
        totalCompletedChapters += count
        startedCourses++
      }
    }
  } catch {
    // ignore storage errors
  }

  return { totalCompletedChapters, startedCourses, byCourse }
}
