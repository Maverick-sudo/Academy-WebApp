import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { cache } from 'react'

export type LabTrackId = 'az-104' | 'az-700' | 'az-700-demos'

export interface LabCompanionFile {
  name: string
  href: string
  description?: string
}

export interface LabGuide {
  track: LabTrackId
  trackLabel: string
  slug: string
  href: string
  title: string
  description: string
  module: string
  order: number
  estimatedTime: string
  difficulty: string
  license: string
  attribution: string
  files: LabCompanionFile[]
  content: string
}

export interface LabTrackMeta {
  id: LabTrackId
  label: string
  shortLabel: string
  description: string
  subject: 'cloud' | 'networking'
}

export const LAB_TRACKS: LabTrackMeta[] = [
  {
    id: 'az-104',
    label: 'AZ-104 · Microsoft Azure Administrator Labs',
    shortLabel: 'AZ-104 Labs',
    description:
      '14 hands-on Azure administration labs covering Entra ID, RBAC, Governance, ARM/Bicep templates, VNets, storage, VMs, Web Apps, containers, backup, and monitoring.',
    subject: 'cloud',
  },
  {
    id: 'az-700',
    label: 'AZ-700 · Azure Network Engineer Exercises',
    shortLabel: 'AZ-700 Exercises',
    description:
      '17 practical Azure networking labs covering VNet design, DNS, global peering, VPN Gateways, Virtual WAN, ExpressRoute, Load Balancer, Application Gateway, Firewall, and Private Link.',
    subject: 'networking',
  },
  {
    id: 'az-700-demos',
    label: 'AZ-700 · Azure Networking Architecture Demos',
    shortLabel: 'AZ-700 Demos',
    description:
      '17 focused walkthrough demos illustrating Azure networking services, routing patterns, DDoS protection, Front Door, NAT Gateway, and Private Link.',
    subject: 'networking',
  },
]

const labsRootDir = path.join(process.cwd(), 'content', 'labs')

export const getLabGuidesByTrack = cache((track: LabTrackId): LabGuide[] => {
  const dir = path.join(labsRootDir, track)
  if (!fs.existsSync(dir)) return []

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.startsWith('.'))

  const guides: LabGuide[] = []

  for (const file of files) {
    const fullPath = path.join(dir, file)
    if (!fs.statSync(fullPath).isFile()) continue
    const raw = fs.readFileSync(fullPath, 'utf8')
    const { data, content } = matter(raw)
    const slug = file.replace(/\.md$/i, '')

    const companionFiles: LabCompanionFile[] = Array.isArray(data.files)
      ? data.files
          .filter((f): f is LabCompanionFile => Boolean(f && typeof f.name === 'string' && typeof f.href === 'string'))
          .map((f) => ({ name: f.name, href: f.href, description: f.description }))
      : []

    guides.push({
      track,
      trackLabel: typeof data.trackLabel === 'string' ? data.trackLabel : track,
      slug,
      href: `/labs/${track}/${slug}`,
      title: typeof data.title === 'string' ? data.title : slug,
      description: typeof data.description === 'string' ? data.description : '',
      module: typeof data.module === 'string' ? data.module : track,
      order: typeof data.order === 'number' ? data.order : 999,
      estimatedTime: typeof data.estimatedTime === 'string' ? data.estimatedTime : '30 min',
      difficulty: typeof data.difficulty === 'string' ? data.difficulty : 'Intermediate',
      license: typeof data.license === 'string' ? data.license : 'MIT',
      attribution: typeof data.attribution === 'string' ? data.attribution : '',
      files: companionFiles,
      content,
    })
  }

  return guides.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
})

export const getAllLabGuides = cache((): LabGuide[] => {
  return LAB_TRACKS.flatMap((t) => getLabGuidesByTrack(t.id))
})

export const getLabGuide = cache((track: string, slug: string): LabGuide | null => {
  if (!LAB_TRACKS.some((t) => t.id === track)) return null
  return getLabGuidesByTrack(track as LabTrackId).find((g) => g.slug === slug) ?? null
})

export function getAdjacentLabGuides(track: LabTrackId, slug: string) {
  const list = getLabGuidesByTrack(track)
  const idx = list.findIndex((g) => g.slug === slug)
  if (idx === -1) return { prev: null, next: null }
  return {
    prev: idx > 0 ? list[idx - 1] : null,
    next: idx < list.length - 1 ? list[idx + 1] : null,
  }
}
