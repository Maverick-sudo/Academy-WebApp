import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { cache } from 'react'
import { getAllDocs } from './content'
import { getAllCourses } from './learn'
import {
  deriveDocTitle,
  estimateReadingMinutes,
  formatDisplayTitle,
  stripMarkdownToPlainText,
} from './title'

export type ContentKind = 'doc' | 'course' | 'chapter' | 'project' | 'publication' | 'lab'

export type CatalogSubject =
  | 'networking'
  | 'security'
  | 'cloud'
  | 'programming'
  | 'systems'
  | 'architecture'
  | 'ai'
  | 'databases'

export type CatalogDifficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export interface CatalogEntry {
  id: string
  kind: ContentKind
  title: string
  description: string
  href: string
  subject: CatalogSubject
  difficulty?: CatalogDifficulty
  readingMinutes?: number
  updated?: string
  prerequisites?: string[]
  related?: string[]
  courseSlug?: string
  courseTitle?: string
}

export interface PublicationAttachment {
  name: string
  href: string
  description?: string
}

export interface PublicationEntry {
  slug: string
  title: string
  description: string
  author: string
  date: string
  readingMinutes: number
  subject: CatalogSubject
  tags: string[]
  series?: string
  attachments?: PublicationAttachment[]
  content: string
}

export interface LabCatalogueItem {
  id: string
  title: string
  category: 'Linux & Server' | 'Cybersecurity' | 'Network Simulation' | 'Packet & Protocol'
  subject: CatalogSubject
  difficulty: CatalogDifficulty
  status: 'Available (Download)' | 'Interactive' | 'Prototype' | 'Planned'
  estimatedTime: string
  description: string
  requirements: string[]
  scenarioId?: string
  href?: string
  externalHref?: string
}

export const SUBJECT_LABELS: Record<CatalogSubject, string> = {
  networking: 'Networking',
  security: 'Cybersecurity',
  cloud: 'Cloud & DevOps',
  programming: 'Programming',
  systems: 'Systems & OS',
  architecture: 'Architecture',
  ai: 'AI & LLMs',
  databases: 'Databases',
}

export const LAB_CATALOG: LabCatalogueItem[] = [
  {
    id: 'ccna-packet-tracer',
    title: 'CCNA Enterprise & Campus Topologies',
    category: 'Network Simulation',
    subject: 'networking',
    difficulty: 'Intermediate',
    status: 'Available (Download)',
    estimatedTime: '2–4 hours',
    description:
      'Five multi-site Cisco Packet Tracer topologies covering campus switching, VLAN segmentation, OSPF routing, WAN links, and financial enterprise design.',
    requirements: ['Cisco Packet Tracer', 'IPv4 subnetting fundamentals'],
    href: '/docs/CCNA-Labs/Packet-Tracer',
  },
  {
    id: 'ansible-ospf-automation',
    title: 'Multi-Site OSPF Automation with Ansible',
    category: 'Network Simulation',
    subject: 'networking',
    difficulty: 'Intermediate',
    status: 'Available (Download)',
    estimatedTime: '90 min',
    description:
      'Automate 6-router and multi-site OSPF configurations using Ansible playbooks, Jinja2 templates, and structured inventory variables.',
    requirements: ['Ansible', 'GNS3 / EVE-NG or Cisco IOS lab', 'OSPF area fundamentals'],
    href: '/docs/automation',
  },
  {
    id: 'tcp-handshake-inspector',
    title: 'TCP Three-Way Handshake & Packet Diagnostics',
    category: 'Packet & Protocol',
    subject: 'networking',
    difficulty: 'Beginner',
    status: 'Interactive',
    estimatedTime: '45 min',
    description:
      'Interactive two-host topology for observing SYN/SYN-ACK/ACK flows, simulating dropped packets, inspecting tcpdump traces, and diagnosing MTU or RST failures.',
    requirements: ['Browser only (Stage 4 live sandbox with local fallback)'],
    scenarioId: 'tcp-three-way',
    href: '/labs/studio/?scenario=tcp-three-way',
  },
  {
    id: 'linux-systemd-networking',
    title: 'Disposable Linux Server & Service Troubleshooting',
    category: 'Linux & Server',
    subject: 'systems',
    difficulty: 'Beginner',
    status: 'Interactive',
    estimatedTime: '60 min',
    description:
      'Boot an isolated Linux container to inspect processes, systemd units, firewall rules, DNS resolution, and socket states from a browser terminal.',
    requirements: ['Browser only (Stage 4 live sandbox with local fallback)'],
    scenarioId: 'linux-networking-basics',
    href: '/labs/studio/?scenario=linux-networking-basics',
  },
  {
    id: 'owasp-web-pentest-sandbox',
    title: 'Isolated Web Application Security Lab (OWASP Top 10)',
    category: 'Cybersecurity',
    subject: 'security',
    difficulty: 'Intermediate',
    status: 'Interactive',
    estimatedTime: '90 min',
    description:
      'Identify, exploit, and remediate injection, broken access control, and authentication flaws inside a strictly isolated disposable target.',
    requirements: ['HTTP fundamentals', 'Browser only (Stage 4 isolated MicroVM / sandbox)'],
    scenarioId: 'sec-web-sqli-ssrf',
    href: '/labs/studio/?scenario=sec-web-sqli-ssrf',
  },
  {
    id: 'vlan-trunking-fault-injection',
    title: 'VLAN Trunking & Spanning Tree Fault Injection',
    category: 'Network Simulation',
    subject: 'networking',
    difficulty: 'Intermediate',
    status: 'Interactive',
    estimatedTime: '60 min',
    description:
      'Configure switch trunks, diagnose native VLAN mismatches, observe STP root-bridge elections, and restore broken inter-VLAN routing.',
    requirements: ['VLAN & Layer 2 switching basics', 'Browser only (Stage 4 multi-node sandbox)'],
    scenarioId: 'vlan-inter-vlan-routing',
    href: '/labs/studio/?scenario=vlan-inter-vlan-routing',
  },
]

export function inferSubject(text: string): CatalogSubject {
  const lower = text.toLowerCase()
  if (/ai|llm|neural|transformer|attention|machine-learning/.test(lower)) return 'ai'
  if (/security|hack|pentest|owasp|defense|offensive|malware|backdoor|vuln|ethical/.test(lower)) return 'security'
  if (/cloud|azure|aws|gcp|expressroute|kubernetes|docker|ansible|devops/.test(lower)) return 'cloud'
  if (/network|ccna|ccnp|ospf|bgp|tcp|ip|vlan|packet|routing|switching|protocol/.test(lower)) return 'networking'
  if (/database|sql|postgres|nosql|mongo/.test(lower)) return 'databases'
  if (/low-level|assembly|c-cpp|architecture|system-architecture|computer-arch/.test(lower)) return 'architecture'
  if (/programming|python|javascript|typescript|php|frontend|web-development/.test(lower)) return 'programming'
  return 'systems'
}

function normalizeDifficulty(value?: string): CatalogDifficulty | undefined {
  if (!value) return undefined
  const lower = value.toLowerCase()
  if (lower.includes('begin')) return 'Beginner'
  if (lower.includes('adv')) return 'Advanced'
  if (lower.includes('inter')) return 'Intermediate'
  return undefined
}

const publicationsDir = path.join(process.cwd(), 'content', 'publications')

export const getPublications = cache((): PublicationEntry[] => {
  if (!fs.existsSync(publicationsDir)) {
    return []
  }

  const files = fs
    .readdirSync(publicationsDir)
    .filter(name => !name.startsWith('.') && /\.(md|mdx)$/i.test(name))

  const items: PublicationEntry[] = []

  for (const file of files) {
    const fullPath = path.join(publicationsDir, file)
    if (!fs.statSync(fullPath).isFile()) continue

    const raw = fs.readFileSync(fullPath, 'utf8')
    const { data, content } = matter(raw)
    const slug = file.replace(/\.(md|mdx)$/i, '')
    const title = deriveDocTitle(data.title, content, slug)
    const plain = stripMarkdownToPlainText(content)
    const description =
      typeof data.description === 'string' && data.description.trim()
        ? data.description.trim()
        : plain.slice(0, 180) + (plain.length > 180 ? '…' : '')

    const attachments: PublicationAttachment[] = Array.isArray(data.attachments)
      ? data.attachments
          .filter((a): a is PublicationAttachment => Boolean(a && typeof a.name === 'string' && typeof a.href === 'string'))
          .map((a) => ({ name: a.name, href: a.href, description: a.description }))
      : []

    items.push({
      slug,
      title,
      description,
      author: typeof data.author === 'string' ? data.author : 'Academy Editorial',
      date: typeof data.date === 'string' ? data.date : '',
      readingMinutes: estimateReadingMinutes(content),
      subject: inferSubject(`${slug} ${title} ${Array.isArray(data.tags) ? data.tags.join(' ') : ''}`),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      series: typeof data.series === 'string' ? data.series : undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      content,
    })
  }

  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
})

export const getPublicationBySlug = cache((slug: string): PublicationEntry | null => {
  return getPublications().find(pub => pub.slug === slug) ?? null
})

export const getCatalog = cache(async (): Promise<CatalogEntry[]> => {
  const entries: CatalogEntry[] = []

  // 1. Docs & projects from content repositories
  const repoConfigs: Array<{ folder: string; kind: ContentKind }> = [
    { folder: 'study-notes', kind: 'doc' },
    { folder: 'automation', kind: 'project' },
    { folder: 'Python-Projects', kind: 'project' },
    { folder: 'CCNA-Labs', kind: 'project' },
  ]

  for (const { folder, kind } of repoConfigs) {
    const docs = getAllDocs(folder)
    for (const doc of docs) {
      const slugPath = doc.slug.join('/')
      const fallback = doc.slug[doc.slug.length - 1] || folder
      const title = deriveDocTitle(doc.meta.title, doc.content, fallback)
      const plain = stripMarkdownToPlainText(doc.content)
      const description =
        (typeof doc.meta.description === 'string' && doc.meta.description.trim()) ||
        (plain ? plain.slice(0, 160) + (plain.length > 160 ? '…' : '') : '')

      let updated: string | undefined = typeof doc.meta.date === 'string' ? doc.meta.date : undefined
      if (!updated) {
        try {
          updated = fs.statSync(doc.filePath).mtime.toISOString().slice(0, 10)
        } catch {
          updated = undefined
        }
      }

      entries.push({
        id: `${kind}:${slugPath}`,
        kind,
        title,
        description,
        href: `/docs/${slugPath}`,
        subject: inferSubject(`${slugPath} ${title}`),
        difficulty: normalizeDifficulty(doc.meta.difficulty),
        readingMinutes: estimateReadingMinutes(doc.content),
        updated,
        prerequisites: Array.isArray(doc.meta.prerequisites) ? doc.meta.prerequisites.map(String) : undefined,
      })
    }
  }

  // 2. Learning paths (courses & chapters)
  const courses = await getAllCourses()
  for (const course of courses) {
    const courseSubject = inferSubject(`${course.slug} ${course.meta.title} ${course.meta.description}`)
    const courseDifficulty = normalizeDifficulty(course.meta.difficulty)

    entries.push({
      id: `course:${course.slug}`,
      kind: 'course',
      title: course.meta.title || formatDisplayTitle(course.slug),
      description: course.meta.description || '',
      href: `/learn/${course.slug}`,
      subject: courseSubject,
      difficulty: courseDifficulty,
      readingMinutes: course.chapters.reduce((sum, ch) => sum + ch.readingTimeMinutes, 0),
    })

    for (const chapter of course.chapters) {
      entries.push({
        id: `chapter:${course.slug}/${chapter.slug}`,
        kind: 'chapter',
        title: chapter.title,
        description: `Chapter ${chapter.order < 999 ? chapter.order : ''} in ${course.meta.title}`.trim(),
        href: `/learn/${course.slug}/${chapter.slug}`,
        subject: courseSubject,
        difficulty: courseDifficulty,
        readingMinutes: chapter.readingTimeMinutes,
        courseSlug: course.slug,
        courseTitle: course.meta.title,
      })
    }
  }

  // 3. Publications
  for (const pub of getPublications()) {
    entries.push({
      id: `publication:${pub.slug}`,
      kind: 'publication',
      title: pub.title,
      description: pub.description,
      href: `/publications/${pub.slug}`,
      subject: pub.subject,
      readingMinutes: pub.readingMinutes,
      updated: pub.date || undefined,
    })
  }

  // 4. Static Lab Catalogue + Imported Azure Lab Guides
  for (const lab of LAB_CATALOG) {
    entries.push({
      id: `lab:${lab.id}`,
      kind: 'lab',
      title: lab.title,
      description: lab.description,
      href: lab.href ?? `/labs#${lab.id}`,
      subject: lab.subject,
      difficulty: lab.difficulty,
    })
  }

  const labsDir = path.join(process.cwd(), 'content', 'labs')
  if (fs.existsSync(labsDir)) {
    for (const track of ['az-104', 'az-700', 'az-700-demos']) {
      const trackDir = path.join(labsDir, track)
      if (!fs.existsSync(trackDir)) continue
      for (const file of fs.readdirSync(trackDir)) {
        if (!file.endsWith('.md') || file.startsWith('.')) continue
        const raw = fs.readFileSync(path.join(trackDir, file), 'utf8')
        const { data } = matter(raw)
        const slug = file.replace(/\.md$/i, '')
        entries.push({
          id: `lab:${track}/${slug}`,
          kind: 'lab',
          title: typeof data.title === 'string' ? data.title : slug,
          description: typeof data.description === 'string' ? data.description : '',
          href: `/labs/${track}/${slug}`,
          subject: track === 'az-104' ? 'cloud' : 'networking',
          difficulty: normalizeDifficulty(data.difficulty),
        })
      }
    }
  }

  return entries
})

export async function getRelatedEntries(
  currentHref: string,
  subject: CatalogSubject,
  limit = 4
): Promise<CatalogEntry[]> {
  const catalog = await getCatalog()
  const candidates = catalog.filter(
    entry => entry.href !== currentHref && entry.subject === subject && entry.kind !== 'lab'
  )

  // Prefer mixing docs, courses, and projects
  const picked: CatalogEntry[] = []
  const seen = new Set<string>()
  for (const preferredKind of ['course', 'doc', 'project', 'chapter'] as ContentKind[]) {
    for (const item of candidates) {
      if (picked.length >= limit) break
      if (item.kind === preferredKind && !seen.has(item.href)) {
        seen.add(item.href)
        picked.push(item)
      }
    }
  }
  return picked.slice(0, limit)
}

export async function getCatalogStats() {
  const catalog = await getCatalog()
  const docs = catalog.filter(e => e.kind === 'doc').length
  const courses = catalog.filter(e => e.kind === 'course').length
  const chapters = catalog.filter(e => e.kind === 'chapter').length
  const projects = catalog.filter(e => e.kind === 'project').length
  const publications = catalog.filter(e => e.kind === 'publication').length
  const labs = catalog.filter(e => e.kind === 'lab').length

  return { docs, courses, chapters, projects, publications, labs }
}
