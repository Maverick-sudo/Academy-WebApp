import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/academy-logo.png"
                alt=""
                width={24}
                height={24}
                className="h-6 w-6 rounded-md shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--foreground)]">Academy</span>
            </div>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              A technical learning studio connecting structured documentation, engineering publications, guided paths, and practical labs.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-3">
              Platform
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Explore
                </Link>
              </li>
              <li>
                <Link href="/docs/study-notes" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="/publications" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Publications
                </Link>
              </li>
              <li>
                <Link href="/learn" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Learning Paths
                </Link>
              </li>
              <li>
                <Link href="/labs" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Interactive Labs
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-3">
              Subjects
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/docs/study-notes/networking-ccna-ccnp" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Networking (CCNA / CCNP)
                </Link>
              </li>
              <li>
                <Link href="/docs/study-notes/security" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Cybersecurity
                </Link>
              </li>
              <li>
                <Link href="/learn/cloud-networking" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  Cloud &amp; Systems
                </Link>
              </li>
              <li>
                <Link href="/learn/ai-llm-foundations" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  AI &amp; LLM Foundations
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-3">
              Project
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/about" className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
                  About Academy
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/Maverick-sudo/Academy-WebApp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors"
                >
                  GitHub Repository
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Maverick-sudo/Academy-WebApp/issues/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-1 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors"
                >
                  Report an Issue
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--muted-foreground)]">
          <p>© {new Date().getFullYear()} Academy. Built with Next.js and MDX.</p>
          <p>Press <kbd className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--card)] font-mono">/</kbd> to search anywhere.</p>
        </div>
      </div>
    </footer>
  )
}
