import type { Metadata } from 'next'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Learn',
  description: 'Structured courses and chapter-based learning paths.',
}

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {children}
    </section>
  )
}
