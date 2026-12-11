// Web Worker for unified Academy search scoring and filtering

self.addEventListener('message', (event) => {
  const { type, docs, query, filters } = event.data

  if (type === 'SEARCH') {
    try {
      const results = performSearch(docs || [], query || '', filters || {})
      self.postMessage({ type: 'RESULTS', results })
    } catch (error) {
      self.postMessage({ type: 'ERROR', error: error.message })
    }
  }
})

function performSearch(docs, rawQuery, filters) {
  const queryLower = rawQuery.trim().toLowerCase()
  if (!queryLower) return []

  const terms = queryLower.split(/\s+/).filter(Boolean)
  const results = []

  for (const doc of docs) {
    if (!doc || !doc.href) continue

    if (filters.kind && filters.kind !== 'all' && doc.kind !== filters.kind) {
      continue
    }
    if (filters.subject && filters.subject !== 'all' && doc.subject !== filters.subject) {
      continue
    }
    if (filters.difficulty && filters.difficulty !== 'all' && doc.difficulty !== filters.difficulty) {
      continue
    }

    const title = typeof doc.title === 'string' ? doc.title : ''
    const description = typeof doc.description === 'string' ? doc.description : ''
    const content = typeof doc.content === 'string' ? doc.content : ''
    const headings = Array.isArray(doc.headings) ? doc.headings : []

    const titleLower = title.toLowerCase()
    const descLower = description.toLowerCase()
    const contentLower = content.toLowerCase()
    const headingsLower = headings.map((h) => String(h).toLowerCase())

    // All terms must appear somewhere across title, headings, description, or content
    let matchedAll = true
    let score = 0
    let matchedHeading = null

    for (const term of terms) {
      let termHit = false

      if (titleLower.includes(term)) {
        termHit = true
        score += 20
        if (titleLower === queryLower) score += 25
        else if (titleLower.startsWith(term)) score += 10
      }

      const hIdx = headingsLower.findIndex((h) => h.includes(term))
      if (hIdx !== -1) {
        termHit = true
        score += 12
        if (!matchedHeading) matchedHeading = headings[hIdx]
      }

      if (descLower.includes(term)) {
        termHit = true
        score += 6
      }

      if (contentLower.includes(term)) {
        termHit = true
        score += 2
      }

      if (!termHit) {
        matchedAll = false
        break
      }
    }

    if (!matchedAll) continue

    // Exact phrase bonus
    if (terms.length > 1) {
      if (titleLower.includes(queryLower)) score += 15
      if (contentLower.includes(queryLower)) score += 5
    }

    // Build clean plain-text excerpt around first match
    let excerpt = ''
    let idx = contentLower.indexOf(queryLower)
    if (idx === -1) idx = contentLower.indexOf(terms[0])

    if (idx !== -1 && content.length > 0) {
      const start = Math.max(0, idx - 60)
      const end = Math.min(content.length, idx + 140)
      excerpt =
        (start > 0 ? '…' : '') +
        content.slice(start, end).trim() +
        (end < content.length ? '…' : '')
    } else if (description) {
      excerpt = description
    } else if (content.length > 0) {
      excerpt = content.slice(0, 160).trim() + (content.length > 160 ? '…' : '')
    }

    results.push({
      id: doc.id || doc.href,
      kind: doc.kind || 'doc',
      title,
      description: description || undefined,
      href: doc.href,
      subject: doc.subject || 'systems',
      difficulty: doc.difficulty || undefined,
      courseTitle: doc.courseTitle || undefined,
      matchedHeading: matchedHeading || undefined,
      excerpt,
      score,
    })
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 40)
}
