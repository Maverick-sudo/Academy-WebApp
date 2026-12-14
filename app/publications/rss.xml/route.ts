import { getPublications } from '@/lib/catalog'

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mavlab.dev').replace(/\/$/, '')

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function GET() {
  const publications = getPublications()

  const itemsXml = publications
    .map((pub) => {
      const link = `${BASE_URL}/publications/${encodeURIComponent(pub.slug)}`
      const pubDate = pub.date ? new Date(pub.date).toUTCString() : new Date().toUTCString()
      return [
        '    <item>',
        `      <title>${escapeXml(pub.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        `      <description>${escapeXml(pub.description)}</description>`,
        `      <pubDate>${pubDate}</pubDate>`,
        '    </item>',
      ].join('\n')
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Academy Publications</title>
    <link>${BASE_URL}/publications</link>
    <description>Long-form engineering articles, practical tutorials, and research notes from Academy.</description>
    <language>en-us</language>
    <atom:link href="${BASE_URL}/publications/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
