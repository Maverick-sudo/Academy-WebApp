import Link from 'next/link'
import Callout from '@/components/learn/Callout'
import CodeBlock from '@/components/CodeBlock'
import ImageZoom from '@/components/ImageZoom'
import { Prerequisites, Checkpoint } from '@/components/learn/TutorialBlocks'
import InteractiveExercise from '@/components/learn/InteractiveExercise'
import { isValidElement, type ComponentProps } from 'react'
import MermaidDynamic from '@/components/MermaidDynamic'

export const mdxComponents = {
  // Suppress duplicate H1 inside chapter MDX so the page header provides the single canonical H1
  h1: () => null,
  a({ href, children, ...props }: ComponentProps<'a'>) {
    if (!href) {
      return <a {...props}>{children}</a>
    }

    if (href.startsWith('http://') || href.startsWith('https://')) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          {children}
        </a>
      )
    }

    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    )
  },
  img({ src, alt }: ComponentProps<'img'>) {
    if (!src || typeof src !== 'string') return null
    return <ImageZoom src={src} alt={alt || 'Diagram'} />
  },
  pre({ children }: ComponentProps<'pre'>) {
    if (isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
      const { className, children: code } = children.props
      if (className?.split(' ').includes('language-mermaid') && typeof code === 'string') {
        return <MermaidDynamic code={code} />
      }
    }
    return <CodeBlock>{children}</CodeBlock>
  },
  code({ children, className, ...props }: ComponentProps<'code'>) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    )
  },
  Callout,
  Prerequisites,
  Checkpoint,
  Exercise: InteractiveExercise,
}
