import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import * as mdx from 'eslint-plugin-mdx'

const config = [
  {
    ignores: [
      '.next/**',
      'out/**',
      'node_modules/**',
      'public/sw.js',
      'public/workbox-*.js',
      'public/search-index*.json',
      'public/mermaid-cache/**',
      'content/**',
      'scripts/**',
      '.github/**',
    ],
  },
  ...nextCoreWebVitals,
  {
    rules: {
      // React 18 app: SSR-safe hydration effects reading localStorage/matchMedia are intentional
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    ...mdx.flat,
    files: ['**/*.mdx'],
    rules: {
      ...mdx.flat.rules,
      'react/jsx-no-undef': 'error',
      'react/no-unescaped-entities': 'error',
      'mdx/no-unused-expressions': 'warn',
    },
  },
]

export default config
