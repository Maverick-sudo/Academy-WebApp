import { cache } from 'react'
import { buildFileTree, FileTreeNode } from './content'
import { formatDisplayTitle } from './title'
import path from 'path'

export type SidebarIconName =
  | 'compass'
  | 'book-open'
  | 'graduation-cap'
  | 'newspaper'
  | 'flask'
  | 'terminal'
  | 'network'
  | 'code'
  | 'folder'
  | 'file-text'

export interface SidebarItem {
  id: string
  label: string
  href?: string
  type: 'file' | 'directory'
  items?: SidebarItem[]
  status?: 'draft' | 'updated' | 'complete'
  icon?: SidebarIconName
}

const contentDir = path.join(process.cwd(), 'content')

const repositories: Array<{
  id: string
  label: string
  path: string
  icon: SidebarIconName
}> = [
  {
    id: 'study-notes',
    label: 'Study Notes',
    path: 'study-notes',
    icon: 'book-open',
  },
  {
    id: 'automation',
    label: 'Automation',
    path: 'automation',
    icon: 'terminal',
  },
  {
    id: 'ccna-labs',
    label: 'CCNA Labs',
    path: 'CCNA-Labs',
    icon: 'network',
  },
  {
    id: 'python-projects',
    label: 'Python Projects',
    path: 'Python-Projects',
    icon: 'code',
  },
]

function treeNodeToSidebarItem(node: FileTreeNode, repoPath: string): SidebarItem {
  const normalizedRepoPath = repoPath.replace(/\/$/, '')
  const cleanNodePath = node.path.replace(/^\//, '')
  const fullPath = [normalizedRepoPath, cleanNodePath].filter(Boolean).join('/')
  const href =
    node.type === 'file'
      ? `/docs/${fullPath.replace(/\/?README$/i, '')}`
      : undefined

  const label =
    node.type === 'file' && node.meta?.title && !/^readme$/i.test(node.meta.title.trim())
      ? node.meta.title.trim()
      : formatDisplayTitle(node.name)

  return {
    id: fullPath,
    label,
    href,
    type: node.type,
    status: node.meta?.status,
    items: node.children?.map(child => treeNodeToSidebarItem(child, repoPath)),
  }
}

export async function generateSidebarStructure(): Promise<SidebarItem[]> {
  const sidebar: SidebarItem[] = [
    {
      id: 'explore',
      label: 'Explore',
      href: '/',
      type: 'file',
      icon: 'compass',
    },
    {
      id: 'docs-home',
      label: 'Documentation',
      href: '/docs/study-notes',
      type: 'file',
      icon: 'book-open',
    },
    {
      id: 'publications',
      label: 'Publications',
      href: '/publications',
      type: 'file',
      icon: 'newspaper',
    },
    {
      id: 'learn',
      label: 'Paths',
      href: '/learn',
      type: 'file',
      icon: 'graduation-cap',
    },
    {
      id: 'labs',
      label: 'Labs',
      href: '/labs',
      type: 'file',
      icon: 'flask',
    },
  ]

  for (const repo of repositories) {
    const repoPath = path.join(contentDir, repo.path)
    const tree = buildFileTree(repoPath)

    if (tree.length > 0) {
      sidebar.push({
        id: repo.id,
        label: repo.label,
        type: 'directory',
        icon: repo.icon,
        items: tree.map(node => treeNodeToSidebarItem(node, repo.path)),
      })
    }
  }

  return sidebar
}

export const getSidebarStructure = cache(async (): Promise<SidebarItem[]> => {
  return generateSidebarStructure()
})
