import type { MetadataRoute } from 'next'
import { getCatalog } from '@/lib/catalog'

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mavlab.dev').replace(/\/$/, '')

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getCatalog()

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/docs/study-notes`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/learn`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/publications`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/labs`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/about`, changeFrequency: 'monthly', priority: 0.6 },
  ]

  const seen = new Set(staticRoutes.map((r) => r.url))
  const dynamicRoutes: MetadataRoute.Sitemap = []

  for (const entry of catalog) {
    if (entry.kind === 'lab') continue
    const url = `${BASE_URL}${entry.href}`
    if (seen.has(url)) continue
    seen.add(url)
    dynamicRoutes.push({
      url,
      lastModified: entry.updated ? new Date(entry.updated) : undefined,
      changeFrequency: 'monthly',
      priority: entry.kind === 'course' ? 0.8 : 0.7,
    })
  }

  return [...staticRoutes, ...dynamicRoutes]
}
