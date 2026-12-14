import './globals.css'
import type { Metadata } from 'next'
import { ThemeProvider } from '@/components/ThemeProvider'
import { getSidebarStructure } from '@/lib/sidebar'
import LayoutClient from '@/components/LayoutClient'
import ServiceWorkerUpdate from '@/components/ServiceWorkerUpdate'
import ClientProviders from '@/components/ClientProviders'
import { WebVitalsReporter } from '@/components/WebVitalsReporter'
import ReadingProgress from '@/components/ReadingProgress'
import KeyboardShortcuts from '@/components/KeyboardShortcuts'
import BackToTop from '@/components/BackToTop'

export const dynamicParams = false
export const revalidate = 3600

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mavlab.dev').replace(/\/$/, '')

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Academy — Technical Knowledge Library, Publications & Labs',
    template: '%s · Academy',
  },
  description:
    'A technical learning studio for networking (CCNA/CCNP), cybersecurity, cloud infrastructure, systems, AI, and engineering practice.',
  openGraph: {
    type: 'website',
    siteName: 'Academy',
    title: 'Academy — Technical Knowledge Library, Publications & Labs',
    description:
      'Read structured documentation, follow guided learning paths, and practice with real-world engineering scenarios.',
  },
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
  },
}

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {}
})();
`

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const sidebarData = await getSidebarStructure()

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-ink)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[var(--primary)] focus:text-[var(--primary-foreground)] focus:font-medium focus:shadow-lg"
        >
          Skip to main content
        </a>
        <WebVitalsReporter />
        <ClientProviders />
        <ReadingProgress />
        <KeyboardShortcuts />
        <BackToTop />
        {process.env.NODE_ENV === 'production' && <ServiceWorkerUpdate />}
        <ThemeProvider>
          <LayoutClient sidebarData={sidebarData}>
            {children}
          </LayoutClient>
        </ThemeProvider>
      </body>
    </html>
  )
}
