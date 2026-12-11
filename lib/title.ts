const ACRONYMS = new Map<string, string>([
  ['ccna', 'CCNA'],
  ['ccnp', 'CCNP'],
  ['ospf', 'OSPF'],
  ['bgp', 'BGP'],
  ['eigrp', 'EIGRP'],
  ['tcp', 'TCP'],
  ['udp', 'UDP'],
  ['ip', 'IP'],
  ['ipv4', 'IPv4'],
  ['ipv6', 'IPv6'],
  ['dns', 'DNS'],
  ['dhcp', 'DHCP'],
  ['arp', 'ARP'],
  ['icmp', 'ICMP'],
  ['http', 'HTTP'],
  ['https', 'HTTPS'],
  ['ssh', 'SSH'],
  ['tls', 'TLS'],
  ['ssl', 'SSL'],
  ['vpn', 'VPN'],
  ['vlan', 'VLAN'],
  ['vlans', 'VLANs'],
  ['nat', 'NAT'],
  ['acl', 'ACL'],
  ['acls', 'ACLs'],
  ['stp', 'STP'],
  ['rstp', 'RSTP'],
  ['mpls', 'MPLS'],
  ['sql', 'SQL'],
  ['nosql', 'NoSQL'],
  ['api', 'API'],
  ['rest', 'REST'],
  ['aws', 'AWS'],
  ['gcp', 'GCP'],
  ['iam', 'IAM'],
  ['ec2', 'EC2'],
  ['vpc', 'VPC'],
  ['cpu', 'CPU'],
  ['gpu', 'GPU'],
  ['ram', 'RAM'],
  ['os', 'OS'],
  ['osi', 'OSI'],
  ['llm', 'LLM'],
  ['llms', 'LLMs'],
  ['ai', 'AI'],
  ['ml', 'ML'],
  ['ui', 'UI'],
  ['ux', 'UX'],
  ['cli', 'CLI'],
  ['mdx', 'MDX'],
  ['php', 'PHP'],
  ['owasp', 'OWASP'],
  ['siem', 'SIEM'],
  ['soc', 'SOC'],
  ['xss', 'XSS'],
  ['csrf', 'CSRF'],
  ['sqli', 'SQLi'],
  ['idor', 'IDOR'],
  ['ad', 'AD'],
  ['pki', 'PKI'],
  ['jwt', 'JWT'],
  ['oauth', 'OAuth'],
  ['json', 'JSON'],
  ['yaml', 'YAML'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['js', 'JS'],
  ['ts', 'TS'],
  ['cpp', 'C++'],
  ['gns3', 'GNS3'],
  ['eveng', 'EVE-NG'],
  ['vnet', 'VNet'],
  ['cidr', 'CIDR'],
  ['mitm', 'MITM'],
  ['ddos', 'DDoS'],
  ['dos', 'DoS'],
  ['ids', 'IDS'],
  ['ips', 'IPS'],
  ['waf', 'WAF'],
  ['rbac', 'RBAC'],
  ['nist', 'NIST'],
  ['iso', 'ISO'],
  ['soc2', 'SOC 2'],
  ['pci', 'PCI'],
  ['hipaa', 'HIPAA'],
  ['gdpr', 'GDPR'],
  ['devops', 'DevOps'],
  ['devsecops', 'DevSecOps'],
  ['cicd', 'CI/CD'],
  ['linux', 'Linux'],
  ['cisco', 'Cisco'],
  ['azure', 'Azure'],
  ['python', 'Python'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['ansible', 'Ansible'],
  ['docker', 'Docker'],
  ['kubernetes', 'Kubernetes'],
  ['wireshark', 'Wireshark'],
  ['nmap', 'Nmap'],
  ['burp', 'Burp'],
  ['metasploit', 'Metasploit'],
])

const LOWERCASE_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from',
  'in', 'into', 'nor', 'of', 'on', 'or', 'over', 'per', 'the', 'to', 'via', 'with',
])

/**
 * Humanize raw filenames, slugs, and camelCase identifiers into clean titles.
 */
export function formatDisplayTitle(value: string): string {
  if (!value) return ''

  // Handle README specially
  if (/^readme$/i.test(value.trim())) {
    return 'Overview'
  }

  // Split camelCase / PascalCase boundaries without breaking acronyms like "TCP" or "CCNA"
  const spaced = value
    .replace(/\.(md|mdx)$/i, '')
    .replace(/^\d+[-_]\s*/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()

  if (!spaced) return value.trim()

  const words = spaced.split(' ')
  return words
    .map((word, index) => {
      const lower = word.toLowerCase()
      const acronym = ACRONYMS.get(lower)
      if (acronym) return acronym

      if (index > 0 && LOWERCASE_WORDS.has(lower)) {
        return lower
      }

      // Preserve already mixed-case technical words like "ExpressRoute" if not split,
      // otherwise title-case cleanly.
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

/**
 * Extract the first top-level H1 heading from markdown content, skipping fenced code blocks.
 */
export function extractFirstHeading(markdown: string): string | null {
  if (!markdown) return null
  const lines = markdown.split(/\r?\n/)
  let inFence = false

  for (const line of lines) {
    const trimmed = line.trim()
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const match = trimmed.match(/^#\s+(.+?)\s*#*$/)
    if (match) {
      return match[1]
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .trim()
    }
  }
  return null
}

/**
 * Derive a clean display title: frontmatter title -> first H1 -> humanized fallback slug.
 */
export function deriveDocTitle(
  metaTitle: string | undefined,
  content: string,
  fallbackSlug: string
): string {
  if (metaTitle && metaTitle.trim() && !/^readme$/i.test(metaTitle.trim())) {
    return metaTitle.trim()
  }
  const h1 = extractFirstHeading(content)
  if (h1 && !/^readme$/i.test(h1)) {
    return h1
  }
  return formatDisplayTitle(fallbackSlug)
}

/**
 * Strip markdown/MDX syntax to clean plain text for excerpts and meta descriptions.
 */
export function stripMarkdownToPlainText(markdown: string): string {
  if (!markdown) return ''
  return markdown
    // Remove frontmatter
    .replace(/^---[\s\S]*?---\s*/, '')
    // Remove fenced code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    // Remove HTML/JSX tags
    .replace(/<[^>]+>/g, ' ')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // Replace links with label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove headings markers
    .replace(/^#{1,6}\s+/gm, '')
    // Remove blockquotes, list markers, hr
    .replace(/^\s*[-*+>]+\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    // Remove inline code / emphasis
    .replace(/[`*_~]/g, '')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Estimate reading time in minutes from raw markdown/MDX word count.
 */
export function estimateReadingMinutes(markdown: string): number {
  const plain = stripMarkdownToPlainText(markdown)
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0
  return Math.max(1, Math.round(words / 200))
}

/**
 * Simple pluralization helper.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  const form = count === 1 ? singular : (plural ?? `${singular}s`)
  return `${count} ${form}`
}
