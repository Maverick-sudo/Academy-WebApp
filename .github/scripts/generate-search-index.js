#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const rootDir = path.join(__dirname, '..', '..');
const contentDir = path.join(rootDir, 'content');
const outputDir = path.join(rootDir, 'public');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'out',
  'build',
  'inventory',
  'roles',
  'playbooks',
  'group_vars',
  'host_vars',
  'templates',
  'defaults',
  'tasks',
  'images-ai',
]);

const ACRONYMS = new Map([
  ['ccna', 'CCNA'], ['ccnp', 'CCNP'], ['ospf', 'OSPF'], ['bgp', 'BGP'],
  ['tcp', 'TCP'], ['udp', 'UDP'], ['ip', 'IP'], ['ipv4', 'IPv4'], ['ipv6', 'IPv6'],
  ['dns', 'DNS'], ['dhcp', 'DHCP'], ['arp', 'ARP'], ['icmp', 'ICMP'],
  ['http', 'HTTP'], ['https', 'HTTPS'], ['ssh', 'SSH'], ['tls', 'TLS'], ['ssl', 'SSL'],
  ['vpn', 'VPN'], ['vlan', 'VLAN'], ['nat', 'NAT'], ['acl', 'ACL'], ['stp', 'STP'],
  ['sql', 'SQL'], ['api', 'API'], ['aws', 'AWS'], ['iam', 'IAM'], ['ec2', 'EC2'],
  ['vpc', 'VPC'], ['os', 'OS'], ['osi', 'OSI'], ['llm', 'LLM'], ['ai', 'AI'],
  ['php', 'PHP'], ['owasp', 'OWASP'], ['siem', 'SIEM'], ['soc', 'SOC'],
  ['xss', 'XSS'], ['csrf', 'CSRF'], ['sqli', 'SQLi'], ['ad', 'AD'],
  ['gns3', 'GNS3'], ['eveng', 'EVE-NG'], ['linux', 'Linux'], ['cisco', 'Cisco'],
  ['azure', 'Azure'], ['python', 'Python'], ['javascript', 'JavaScript'],
  ['ansible', 'Ansible'], ['docker', 'Docker'], ['kubernetes', 'Kubernetes'],
]);

const LOWERCASE_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from',
  'in', 'into', 'nor', 'of', 'on', 'or', 'over', 'per', 'the', 'to', 'via', 'with',
]);

function shouldSkip(name) {
  return !name || name.startsWith('.') || EXCLUDED_DIRS.has(name);
}

function formatDisplayTitle(value) {
  if (!value) return '';
  if (/^readme$/i.test(value.trim())) return 'Overview';

  const spaced = value
    .replace(/\.(md|mdx)$/i, '')
    .replace(/^\d+[-_]\s*/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  if (!spaced) return value.trim();

  return spaced
    .split(' ')
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (ACRONYMS.has(lower)) return ACRONYMS.get(lower);
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) return lower;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function extractHeadings(markdown) {
  const headings = [];
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  let firstH1 = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = trimmed.match(/^(#{1,3})\s+(.+?)\s*#*$/);
    if (match) {
      const level = match[1].length;
      const clean = match[2]
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .trim();
      if (!clean) continue;
      if (level === 1 && !firstH1) {
        firstH1 = clean;
      } else if (level >= 2 && headings.length < 30) {
        headings.push(clean);
      }
    }
  }
  return { firstH1, headings };
}

function stripMarkdown(markdown) {
  if (!markdown) return '';
  return markdown
    .replace(/^---[\s\S]*?---\s*/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+>]+\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[`*_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferSubject(text) {
  const lower = text.toLowerCase();
  if (/ai|llm|neural|transformer|attention|machine-learning/.test(lower)) return 'ai';
  if (/security|hack|pentest|owasp|defense|offensive|malware|backdoor|vuln|ethical/.test(lower)) return 'security';
  if (/cloud|azure|aws|gcp|expressroute|kubernetes|docker|ansible|devops/.test(lower)) return 'cloud';
  if (/network|ccna|ccnp|ospf|bgp|tcp|ip|vlan|packet|routing|switching|protocol/.test(lower)) return 'networking';
  if (/database|sql|postgres|nosql|mongo/.test(lower)) return 'databases';
  if (/low-level|assembly|c-cpp|architecture|system-architecture/.test(lower)) return 'architecture';
  if (/programming|python|javascript|typescript|php|frontend|web-development/.test(lower)) return 'programming';
  return 'systems';
}

function normalizeDifficulty(value) {
  if (!value || typeof value !== 'string') return undefined;
  const lower = value.toLowerCase();
  if (lower.includes('begin')) return 'Beginner';
  if (lower.includes('adv')) return 'Advanced';
  if (lower.includes('inter')) return 'Intermediate';
  return undefined;
}

function getMarkdownFiles(dir, baseDir = dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;

  const items = fs.readdirSync(dir);
  for (const item of items) {
    if (shouldSkip(item)) continue;
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      files.push(...getMarkdownFiles(fullPath, baseDir));
    } else if (item.endsWith('.md') || item.endsWith('.mdx')) {
      files.push(path.relative(baseDir, fullPath));
    }
  }
  return files;
}

function parseCourseMetaTs(metaFilePath) {
  if (!fs.existsSync(metaFilePath)) return {};
  const raw = fs.readFileSync(metaFilePath, 'utf8');
  const titleMatch = raw.match(/title\s*:\s*['"`]([^'"`]+)['"`]/);
  const descMatch = raw.match(/description\s*:\s*['"`]([^'"`]+)['"`]/);
  const diffMatch = raw.match(/difficulty\s*:\s*['"`]([^'"`]+)['"`]/);
  const durMatch = raw.match(/duration\s*:\s*['"`]([^'"`]+)['"`]/);
  return {
    title: titleMatch ? titleMatch[1] : undefined,
    description: descMatch ? descMatch[1] : '',
    difficulty: diffMatch ? diffMatch[1] : undefined,
    duration: durMatch ? durMatch[1] : undefined,
  };
}

function cleanupOldIndices() {
  if (!fs.existsSync(outputDir)) return;
  const existing = fs.readdirSync(outputDir);
  let removed = 0;
  for (const file of existing) {
    if (/^search-index-(?!manifest\.json).*\.json$/.test(file)) {
      fs.unlinkSync(path.join(outputDir, file));
      removed++;
    }
  }
  if (removed > 0) {
    console.log(`✓ Cleaned up ${removed} stale search index file(s)`);
  }
}

function generateSearchIndex() {
  cleanupOldIndices();

  const buildVersion = Date.now();
  const shards = {
    doc: [],
    course: [],
    chapter: [],
    project: [],
    publication: [],
  };

  // 1. Docs & Projects
  const repoConfigs = [
    { repo: 'study-notes', kind: 'doc' },
    { repo: 'automation', kind: 'project' },
    { repo: 'Python-Projects', kind: 'project' },
    { repo: 'CCNA-Labs', kind: 'project' },
  ];

  for (const { repo, kind } of repoConfigs) {
    const repoPath = path.join(contentDir, repo);
    if (!fs.existsSync(repoPath)) continue;

    const files = getMarkdownFiles(repoPath);
    for (const file of files) {
      const fullPath = path.join(repoPath, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      let data = {};
      let content = raw;
      try {
        const parsed = matter(raw);
        data = parsed.data || {};
        content = parsed.content || '';
      } catch {
        // fallback to raw
      }

      const normalized = file
        .replace(/\.(md|mdx)$/i, '')
        .replace(/\/README$/i, '');
      const segments = /^README$/i.test(normalized)
        ? []
        : normalized.split(path.sep).filter(Boolean);

      const slugParts = [repo, ...segments];
      const href = `/docs/${slugParts.map(encodeURIComponent).join('/')}`;
      const fallbackName = slugParts[slugParts.length - 1] || repo;
      const { firstH1, headings } = extractHeadings(content);
      const rawTitle =
        (typeof data.title === 'string' && data.title.trim() && !/^readme$/i.test(data.title.trim())
          ? data.title.trim()
          : null) ||
        (firstH1 && !/^readme$/i.test(firstH1) ? firstH1 : null) ||
        formatDisplayTitle(fallbackName);

      const plainText = stripMarkdown(content);
      const description =
        (typeof data.description === 'string' && data.description.trim()) ||
        (plainText ? plainText.slice(0, 160) : '');

      shards[kind].push({
        id: `${kind}:${slugParts.join('/')}`,
        kind,
        title: rawTitle,
        description,
        href,
        slug: slugParts.join('/'),
        subject: inferSubject(`${slugParts.join('/')} ${rawTitle}`),
        difficulty: normalizeDifficulty(data.difficulty),
        headings,
        content: plainText.slice(0, 2400),
      });
    }
  }

  // 2. Learning Paths (courses + chapters in content/learn)
  const learnDir = path.join(contentDir, 'learn');
  if (fs.existsSync(learnDir)) {
    const courses = fs
      .readdirSync(learnDir)
      .filter(name => !shouldSkip(name) && fs.statSync(path.join(learnDir, name)).isDirectory());

    for (const courseSlug of courses) {
      const coursePath = path.join(learnDir, courseSlug);
      const meta = parseCourseMetaTs(path.join(coursePath, 'meta.ts'));
      const courseTitle = meta.title || formatDisplayTitle(courseSlug);
      const courseSubject = inferSubject(`${courseSlug} ${courseTitle} ${meta.description || ''}`);
      const courseDifficulty = normalizeDifficulty(meta.difficulty);

      const chapterFiles = fs
        .readdirSync(coursePath)
        .filter(file => file.endsWith('.mdx') && !file.startsWith('.'))
        .sort();

      const chapterTitles = [];

      for (const file of chapterFiles) {
        const chapterSlug = file.replace(/\.mdx$/i, '');
        const fullPath = path.join(coursePath, file);
        const raw = fs.readFileSync(fullPath, 'utf8');
        let data = {};
        let content = raw;
        try {
          const parsed = matter(raw);
          data = parsed.data || {};
          content = parsed.content || '';
        } catch {
          // fallback
        }

        const { firstH1, headings } = extractHeadings(content);
        const chapterTitle =
          (typeof data.title === 'string' && data.title.trim()) ||
          firstH1 ||
          formatDisplayTitle(chapterSlug);
        chapterTitles.push(chapterTitle);

        const plainText = stripMarkdown(content);
        const description =
          (typeof data.description === 'string' && data.description.trim()) ||
          `${courseTitle} — ${plainText.slice(0, 140)}`;

        shards.chapter.push({
          id: `chapter:${courseSlug}/${chapterSlug}`,
          kind: 'chapter',
          title: chapterTitle,
          description,
          href: `/learn/${encodeURIComponent(courseSlug)}/${encodeURIComponent(chapterSlug)}`,
          slug: `${courseSlug}/${chapterSlug}`,
          courseTitle,
          subject: courseSubject,
          difficulty: courseDifficulty,
          headings,
          content: plainText.slice(0, 2400),
        });
      }

      shards.course.push({
        id: `course:${courseSlug}`,
        kind: 'course',
        title: courseTitle,
        description: meta.description || `Structured learning path with ${chapterFiles.length} chapters.`,
        href: `/learn/${encodeURIComponent(courseSlug)}`,
        slug: courseSlug,
        subject: courseSubject,
        difficulty: courseDifficulty,
        headings: chapterTitles.slice(0, 20),
        content: `${meta.description || ''} ${chapterTitles.join(' ')}`.trim().slice(0, 2400),
      });
    }
  }

  // 3. Publications (content/publications)
  const pubDir = path.join(contentDir, 'publications');
  if (fs.existsSync(pubDir)) {
    const pubFiles = getMarkdownFiles(pubDir);
    for (const file of pubFiles) {
      const fullPath = path.join(pubDir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      let data = {};
      let content = raw;
      try {
        const parsed = matter(raw);
        data = parsed.data || {};
        content = parsed.content || '';
      } catch {
        // fallback
      }

      const slug = file.replace(/\.(md|mdx)$/i, '');
      const { firstH1, headings } = extractHeadings(content);
      const title = (typeof data.title === 'string' && data.title.trim()) || firstH1 || formatDisplayTitle(slug);
      const plainText = stripMarkdown(content);

      shards.publication.push({
        id: `publication:${slug}`,
        kind: 'publication',
        title,
        description: (typeof data.description === 'string' && data.description.trim()) || plainText.slice(0, 160),
        href: `/publications/${encodeURIComponent(slug)}`,
        slug,
        subject: inferSubject(`${slug} ${title}`),
        headings,
        content: plainText.slice(0, 2400),
      });
    }
  }

  // 4. Imported Lab Guides (content/labs/{az-104, az-700, az-700-demos})
  const labsDir = path.join(contentDir, 'labs');
  if (fs.existsSync(labsDir)) {
    const tracks = fs
      .readdirSync(labsDir)
      .filter(name => !shouldSkip(name) && fs.statSync(path.join(labsDir, name)).isDirectory());

    for (const track of tracks) {
      const trackPath = path.join(labsDir, track);
      const labFiles = getMarkdownFiles(trackPath);
      for (const file of labFiles) {
        const fullPath = path.join(trackPath, file);
        const raw = fs.readFileSync(fullPath, 'utf8');
        let data = {};
        let content = raw;
        try {
          const parsed = matter(raw);
          data = parsed.data || {};
          content = parsed.content || '';
        } catch {
          // fallback
        }

        const slug = file.replace(/\.(md|mdx)$/i, '');
        const { firstH1, headings } = extractHeadings(content);
        const title = (typeof data.title === 'string' && data.title.trim()) || firstH1 || formatDisplayTitle(slug);
        const plainText = stripMarkdown(content);

        shards.project.push({
          id: `lab:${track}/${slug}`,
          kind: 'project',
          title,
          description: (typeof data.description === 'string' && data.description.trim()) || plainText.slice(0, 160),
          href: `/labs/${encodeURIComponent(track)}/${encodeURIComponent(slug)}`,
          slug: `${track}/${slug}`,
          subject: track === 'az-104' ? 'cloud' : 'networking',
          difficulty: normalizeDifficulty(data.difficulty),
          headings,
          content: plainText.slice(0, 2400),
        });
      }
    }
  }

  // Write sharded files + manifest
  const filesMap = {};
  let totalDocs = 0;
  let totalBytes = 0;

  for (const [kind, docs] of Object.entries(shards)) {
    const filename = `search-index-${kind}-v${buildVersion}.json`;
    const outputPath = path.join(outputDir, filename);
    const payload = JSON.stringify(docs);
    fs.writeFileSync(outputPath, payload);
    filesMap[kind] = filename;
    totalDocs += docs.length;
    totalBytes += Buffer.byteLength(payload, 'utf8');
    console.log(`✓ Generated ${filename} (${docs.length} items, ${(Buffer.byteLength(payload, 'utf8') / 1024).toFixed(1)} KB)`);
  }

  const manifest = {
    version: buildVersion,
    files: filesMap,
    counts: Object.fromEntries(Object.entries(shards).map(([k, v]) => [k, v.length])),
  };

  fs.writeFileSync(
    path.join(outputDir, 'search-index-manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  console.log(`✓ Generated search-index-manifest.json`);
  console.log(`✓ Total: ${totalDocs} indexed items (${(totalBytes / 1024).toFixed(1)} KB across ${Object.keys(shards).length} shards)`);
}

generateSearchIndex();
