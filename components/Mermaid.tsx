import fs from 'fs'
import path from 'path'
import { getMermaidHash, normalizeMermaidCode } from '@/lib/mermaid/getMermaidHash'
import MermaidDynamic from './MermaidDynamic'
import ImageZoom from './ImageZoom'

interface MermaidProps {
  code: string
}

export default function Mermaid({ code }: MermaidProps) {
  const normalizedCode = normalizeMermaidCode(code)
  const hash = getMermaidHash(normalizedCode)
  const svgPath = `/mermaid-cache/${hash}.svg`
  const svgFilePath = path.join(process.cwd(), 'public', 'mermaid-cache', `${hash}.svg`)
  const hasSvg = fs.existsSync(svgFilePath)
  const svgContent = hasSvg ? fs.readFileSync(svgFilePath, 'utf8') : ''
  const hasMermaidError =
    svgContent.includes('Syntax error in text') || svgContent.includes('mermaid version')

  if (!hasSvg || hasMermaidError) {
    return <MermaidDynamic code={normalizedCode} />
  }

  return (
    <div className="relative my-6 not-prose">
      <div className="max-h-[600px] overflow-auto rounded-xl border border-[var(--border)] bg-white dark:bg-slate-900 p-4">
        <ImageZoom src={svgPath} alt="Technical diagram" />
      </div>
    </div>
  )
}
