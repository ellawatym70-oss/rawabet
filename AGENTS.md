# AGENTS.md — Rawabet (روابط) Engineering & Design Directives

This repository contains **Rawabet (روابط)**, an Arabic-first (`RTL-First`) digital journalism platform on screen addiction and digital wellbeing (`Read` Mode) paired with an editorial CMS dashboard (`Operate` Mode).

Every coding agent and contributor MUST obey these directives without exception.

---

## 1. Authoritative References & Locked Decisions (Read Before Coding)

1. Read `rawabet_prd.md` (v1.2) completely before editing or scaffolding any feature. It is the **Single Source of Truth**.
2. Read `docs/PRODUCT.md` for Brand Brain, Calm Journalism principles, Arabic microcopy rules, and 100% Launch-Readiness gates.
3. Read `design-system/MASTER.md` and `design-system/tokens.css` before building or modifying any UI component. In Phases 1–3, also read the matching page spec under `design-system/pages/` (`frontpage.md`, `article-reader.md`, `editor-dashboard.md`) when present.
4. On any conflict between existing code and `rawabet_prd.md`, **the PRD wins** (§16.8), subject to the locked Phase 0 decisions below. Surface any conflict clearly and propose the smallest safe fix.

### Locked Phase 0 Decisions (Lead Engineer Sign-Off)
- **Package manager:** Standardize on `npm` (do not install or require `pnpm`).
- **Typography:** `Alexandria` (`400/500/600/700`) for UI/navigation/controls/studio and `Amiri` (`400/700`) for editorial `display`/`h1` headlines (`700`) and long-form Arabic article body prose (`400`, `18px` mobile / `20px` desktop).
- **Fact-checking permission:** Represent reviewer capability via a composable `can_review_facts` boolean flag on editorial accounts (not a standalone rigid role).
- **Windows Python command:** Always invoke `python` (never `python3`, which triggers the Windows Store App Execution Alias).
- **Color, contrast & logo lock:** Primary accent and broken-link mark accent locked to `#B4462A` (Light) / `#DF7559` (Dark), alongside tuned `--ink-muted: #6E6762`, `--status-warning: #AD4F08`, `--border-control`, and `--ink-on-accent` (`var(--surface-canvas)`). `rawabet-mark.svg` uses a strictly orthogonal (`0° / 90°`, unrotated) bold interlock (`6.8` stroke on `64x64`): an intact horizontal left link (`#1C1917` / `#ECE8DF`) and a vertical terracotta right link (`#B4462A` / `#DF7559`) fractured open on its inner left side (crossing in front at the upper edge, open middle gap, resuming cleanly at the bottom U-curve); `rawabet-mark-mono.svg` mirrors this in `currentColor` with a subtle crossing gap. Keep `skills-lock.json` tracked.
- **Backend, Supabase Env & MCP Workflow:** Use a **dedicated Supabase Cloud project** for development (not Docker Local), while keeping **100% of SQL migrations, RLS policies, and storage buckets tracked in Git** (`supabase/migrations/*.sql`). Standardize on modern Supabase keys:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, client/RLS-governed)
  - `SUPABASE_SECRET_KEY` (`sb_secret_...`, strictly server-only, never `NEXT_PUBLIC_`)
  - **Owner-supervised database workflow:** Agents work from local schema, migrations, code and fixtures. Only the owner runs checks, SQL, migrations and advisors against hosted Supabase, including tests that would connect indirectly through the application. Provide complete SQL or commands, the execution location, expected results and what redacted output to return. Keep versioned migrations in `supabase/migrations/`. Never request account linking, sign-in, secrets or sensitive records.
- **Zero-Egress YouTube Inline Videos (`P0`):** Never allow video uploads to Supabase Storage (block video MIME types in Media Manager). Editors paste YouTube URLs into a TipTap YouTube block that validates and stores only `videoId`; public pages render a lightweight **Click-to-Load Privacy Facade** (thumbnail + title + Play button, zero initial YouTube JS) that mounts `https://www.youtube-nocookie.com/embed/{videoId}?rel=0&modestbranding=1&autoplay=1` inline only upon user click.
- **Performance, Caching & Continuity Standards:** Render page content via CSR backed by Next.js Route Handlers, while serving route metadata, redirects, and SEO resources on the server. Use responsive lazy images (`loading="lazy"`, `decoding="async"`), calm purposeful CSS motion (`120ms–220ms`, `prefers-reduced-motion`), and no `select('*')` on heavy `content_json` columns in list views (avoid premature low-end device restrictions unless real-world testing exposes a bottleneck). Enforce multi-layer caching (Next.js server data cache with granular tags `frontpage`, `article:{slug}`, `section:{slug}` revalidated immediately upon publish/update + `Cache-Control` headers on media and `no-store` for mutable public JSON), Supavisor connection pooling, `version` Optimistic Locking on `articles`, partial/composite published indexes + `GIN` (`pg_trgm`) for Arabic search, React Error Boundaries, `/api/health`, and editor `localStorage` draft backup with automatic retry on network drop.
- **Next.js 16 Conventions:** Use `src/proxy.ts` (`export async function proxy(...)`) instead of deprecated `middleware.ts`, keep `cacheComponents: true` in `next.config.ts`, call `await connection()` in dynamic request-time routes/handlers (e.g. `/api/health`), and consult `node_modules/next/dist/docs/` as the local authoritative Next.js 16 reference.
- **Newsroom Architecture & Public IA Lock (Task #06.5):**
  - *Internal Compass Only:* `الأسباب / المخاطر / الحلول` are implicit editorial compass principles—NEVER public categories, navigation links, homepage sections, or required publish-gate fields.
  - *Public Sections & Navigation:* Real sections are the 6 journalistic formats (`news`, `investigation`, `article`, `interview`, `story`, `data_report`) + `collections` (`ملفات خاصة`). Public header uses **Fixed tabs** (`الرئيسية · أخبار · تحقيقات · مقالات`) + **Dynamic tabs** (`قصص · حوارات · بيانات · ملفات خاصة` shown only when >= 1 published item exists, collapsing overflow > 2 items cleanly into `المزيد`).
  - *Hybrid Frontpage Rule:* Default homepage stream lists all published articles chronologically (`published_at DESC`), elevating optional curator overrides from `frontpage_slots` to the top while deduping automatically.
  - *Optional Discovery Metadata:* `angles` & `tags` are strictly optional filtering/topic tags.

---

## 2. Phased Skills Matrix (§4.4)

Skills live in `.agents/skills/`. **Do NOT pre-install skills from later phases** to prevent context bloat. Activate only the skills assigned to the current phase:

| Phase | Scope | Required Skills |
| :--- | :--- | :--- |
| **Phase 0** | Foundation, design system, contrast audit, vector mark | `superpowers`, `ui-ux-pro-max`, `impeccable` |
| **Phase 1** | Core architecture, Next.js + Supabase, migrations/RLS, atomic UI | Phase 0 + `supabase`, `vercel/next.js`, `react-best-practices`, `unslop`, `agent-browser` (and `graphify` at Phase 1 close) |
| **Phase 2** | Editor Studio (`/studio`), RBAC/RLS, TipTap RTL, Media, Frontpage Curator | Phase 1 active + `strix` |
| **Phase 3** | Public Journalism Site (`/`), 6 templates, Arabic FTS search, SEO | `superpowers`, `graphify`, `vercel/next.js`, `react-best-practices`, `impeccable`, `unslop`, `agent-browser` |
| **Phase 4** | Production readiness, OWASP/RLS audit, CWV, `DEPLOYMENT_RUNBOOK.md` | `superpowers`, `strix`, `unslop`, `impeccable`, `agent-browser`, `react-best-practices` |

- After installing new skills in `.agents/skills/`, reload skills (`/skills reload`) or start a fresh session before relying on them.
- Never claim an uninstalled or locally blocked tool/skill ran. Report exact tool failures immediately and apply documented fallback standards.

---

## 3. Execution Discipline (§16)

1. **Plan first:** Before every task, write a brief execution plan stating: target files, active skills, exact changes, and verification steps.
2. **One small task at a time:** Do not rewrite unrelated modules or jump ahead of the active phase boundary.
3. **Verify environment reality:** Inspect existing files, dependencies, and installed tools first; never assume a package, service, or skill exists just because it appears in the PRD.
4. **No unapproved dependencies:** Never install a new npm package or external service without stating the reason, bundle/ops cost, architectural impact, and obtaining Lead Engineer approval.
5. **Protect shared contracts:** Never modify an approved feature or shared component without listing every downstream route/component affected (§16.7).

---

## 4. Non-Negotiable Technical & Design Rules

### 4.1 RTL-First & CSS Logical Properties
- Set `dir="rtl"` and `lang="ar"` at the document root by default.
- Use **CSS logical properties exclusively** (`margin-inline-start`, `margin-inline-end`, `padding-inline-start`, `padding-inline-end`, `inset-inline-*`, `border-inline-*`, `text-align: start`, Tailwind `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`). Physical `left`/`right` directional offsets are forbidden in UI styles.
- **Never** apply positive `letter-spacing` to Arabic text.
- **Never** use `text-align: justify` on Arabic reading columns; use `text-align: start`.
- Mirror **directional icons only** (arrows, chevrons, progress direction); keep non-directional icons (`search`, `clock`, `bookmark`, `link-broken`) unmirrored.

### 4.2 Design Tokens Only (Zero Hardcoded Values)
- Never hardcode hex/RGB colors, font sizes, spacing px values, border radii, or shadows inside components.
- Consume semantic CSS custom properties from `design-system/tokens.css` (`--surface-*`, `--ink-*`, `--border-*`, `--accent-*`, `--status-*`, `--space-*`, `--radius-*`, `--text-*`, `--motion-*`) exclusively.
- Maintain strict WCAG 2.2 AA contrast (`>= 4.5:1` normal text, `>= 3.0:1` large text and `--border-control` interactive UI boundaries) and AAA (`>= 7.0:1`) on primary article body text.
- Never convey meaning by color alone; pair status indicators with an icon and explicit Arabic label.

### 4.3 Zero Hardcoded URLs (100% Deployment-Ready, §11.4)
- **Never** hardcode `http://localhost:3000` or any fixed production/staging domain in application code, metadata, `sitemap.xml`, `robots.txt`, Open Graph tags, or storage helpers.
- Read all environment-specific URLs and keys strictly from validated environment variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SECRET_KEY`, etc.) checked via `Zod` at startup.
- Optional integrations (analytics, newsletter email keys) must degrade cleanly when unset in local development.

### 4.4 Calm Journalism, Anti-Slop & Editorial Integrity
- **Zero `Lorem ipsum`**, placeholder testimonials, fake metrics, or invented journalistic sources/quotes.
- **Zero addictive UX patterns:** no infinite scroll (use explicit pagination), no media autoplay, no reading-interruption modals/popups, no ad-tracking pixels, no urgent notification badges.
- **Zero AI Slop (§4.3):** no card-inside-card nesting, no monotonous identical card grids, no neon/purple gradients, no gradient blobs, no glassmorphism panels, no single-word rainbow headline highlights, no fake `01/02/03` numbering on non-sequential items, no emoji icons, no `scale(1.05)` card hover zooms.
- Follow Rawabet's Arabic Brand Brain tone (§2.2): calm, precise, warm, non-preachy, and verb-consistent between action buttons and confirmation notices.
- Enforce RBAC and editorial Quality Gates on the **server and via Postgres RLS**, never merely in client UI.

---

## 5. Verification Before Completion (§13 & §16.11)

Never declare a task or phase "done" without concrete, observed evidence from this session:
- **Phase 0:** Mathematical WCAG 2.x contrast output, verified `.agents/skills/` layout, valid token files, and inspected vector logo + HTML preview.
- **Phases 1–4:** Real unit/integration/RLS test outputs, `strix` security checks where applicable, production build verification (`npm run build` + `npm run start`, never `next dev` alone), and `agent-browser` screenshots across `390px`, `768px`, and `1440px` in both Light and Dark modes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
