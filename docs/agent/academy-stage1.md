# Academy — Stage 1 Plan and Decisions

Status: **Approved** by the operator. Source plan: `implementation_plan.md` (Antigravity brain `b67599d3-…`). This file is the in-repo record; where it conflicts with the original plan, this file wins.

## Goal

Evolve Academy from a documentation site into one coherent learning platform (Library → Publications → Labs). **Stage 1 only**: identity, homepage, navigation, search, page templates, accessibility, dark mode, and audit-defect fixes. Lab execution infrastructure is out of scope (Stage 4, separate project).

## Operator decisions (binding)

| # | Decision |
|---|---|
| 1 | Keep **Next.js 16 / React 18 / MDX / Tailwind 3**. No Vue rewrite, no Tailwind 4 migration. |
| 2 | **Stage 1 scope only.** |
| 3 | Product name stays **"Academy"** for now. Do not rename. |
| 4 | `/learn/**` **keeps its URL**. It may be labelled "Paths" in the UI; no `/paths` route, no redirects. |
| 5 | **Publications stays in the nav** (`/publications`), even while empty. This overrides the plan's "hidden until first article" assumption. The index must render a sensible empty state. |
| 6 | Ignore earlier HTML prototypes. Design fresh: editorial-light default, proper dark mode, instrument-style dark (`data-surface="instrument"`) reserved for future labs. |
| 7 | Commit current uncommitted edits to `wip/pre-redesign` (not pushed), then work on a clean `stage1-redesign` branch from `main`. `/about` and `Footer` are rebuilt, not built upon. |
| 8 | Leave untracked content (OCR PDF, AI memoir drafts, `content/learn/**` PDFs/publication drafts) untouched. |

## Navigation and routes

Nav: **Explore · Docs · Publications · Paths · Labs · About**

| Route | Status |
|---|---|
| `/` | Redesigned Explore page (search-first hero, featured paths, recent docs, subject grid, "Labs coming soon") |
| `/docs/**` | Keep; documentation template |
| `/learn/**` | Keep URL; labelled "Paths" |
| `/publications` | New; fed from `content/publications/`; always in nav; empty state until first article |
| `/labs` | New; static catalogue only, no execution |
| `/about` | New; résumé moves off the homepage |
| `not-found` | Fix React #418 hydration error; add search and suggestions |

## Workstreams

- **A. Safety/baseline:** branches above; baseline `npm run build`, route list, bundle size, Lighthouse on 5 pages.
- **B. Content model:** `lib/catalog.ts` unified typed catalog (`doc|course|chapter|project|lab`); title derivation frontmatter → h1 → humanized filename; exclude `.archive`/dotted paths; pluralization helper; reading time from word count.
- **C. Search (highest priority):** index all of `content/` including `learn` in `.github/scripts/generate-search-index.js`; clean titles and plain-text excerpts; boosted headings; grouped results, highlighting, filter chips; dedupe manifest fetches; platform-aware shortcut label. Acceptance: "OSPF" returns docs, chapters and automation labs.
- **D. Templates/components:** DocLayout, PublicationLayout (new), TutorialLayout (guaranteed single h1), unified CodeBlock, ImageZoom, Callout, Prerequisites/Checkpoint (opt-in), Lucide icons replacing emoji, per-page `generateMetadata`, sitemap, robots.
- **E. Design system:** CSS-variable tokens in `app/globals.css`; reading serif/sans pair via `next/font`; ~70ch measure; honour `prefers-color-scheme` and `prefers-reduced-motion`. No GSAP/Motion/shadcn; no new animation dependency.
- **F. Accessibility/responsive:** mobile header collapse, ≥44px targets, skip link, landmarks, focus rings, WCAG AA in both themes.
- **Deferred:** bookmarks, recently viewed, publication series, feedback backend, interactive diagrams, browser terminal, lab execution.

## Verification gates

```
npm run validate:mdx
npm run lint
npx tsc --noEmit
npm run build
npm run analyze
```

Plus a Playwright smoke script (nav routes 200, no `.archive` links, one h1 per chapter, "OSPF" search returns each kind, no console errors on `/` and 404), an internal link check, and Lighthouse (a11y ≥ 95, no performance regression). Manual: theme persistence, 390px layout, keyboard-only search/sidebar, 10-page title/h1/breadcrumb spot check.

## Risks

- Search index growth from indexing all content: shard per kind, truncate excerpts, report size.
- Both `package-lock.json` and `pnpm-lock.yaml` exist (CI uses pnpm): do not change dependencies.
- `.next` and `out/` are gitignored local artefacts.
