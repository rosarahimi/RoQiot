# ROQIOT — website & Robot Studio

ROQIOT is the robotics brand of **NAJAH AI**. This repository contains the public website, the real-time 3D **Robot Studio**, the customer dashboard, the staff administration area, and the database schema / edge function for the secure backend.

* Frontend: React 19 · TypeScript · Vite · React Router · three.js via React Three Fiber / drei · Zustand · Zod
* Backend (managed): Supabase — Auth, PostgreSQL with Row Level Security, Edge Functions
* Hosting: GitHub Pages (frontend only) → `https://rosarahimi.github.io/RoQiot/` (verify after the first deploy), later `ROQIOT.NajahAI.com`

> **GitHub Pages is static hosting.** It provides no server or database. Authentication, designs, quotations, inquiries and admin features run on Supabase and **stay disabled (with truthful messages) until you configure it**.

## Quick start
```bash
npm ci
cp .env.example .env.local      # fill in Supabase values when you have them
npm run dev                     # http://localhost:5173/RoQiot/
npm run typecheck && npm test && npm run test:rls && npm run build
```
Without Supabase the public pages and Robot Studio work; designs autosave to IndexedDB ("Saved on this device"); sign-in, cloud sync, dashboard, admin, quotation and contact submission show an explicit "not configured" state.

## What is real, what needs configuration
| Area | Status |
|---|---|
| Pages: Home, Robots, Robot detail, Research, Article, Projects, Project, Media, Partners, Support, About, Contact, Legal ×6 | Implemented. Content is honest placeholder/educational content; no fabricated customers, awards, partners or contact details. |
| Robot Studio (3D, modular assembly, snapping, drag & drop, undo/redo, views, ortho/perspective, lighting presets, x-ray, adaptive quality, export JSON/CSV/GLB/PNG) | Implemented, unit-tested logic. Geometry is **procedural primitives** defined in `src/studio/registry.ts`; the schema supports a per-part `glb` URL for optimised models once licensed/produced. |
| Autosave & recovery (IndexedDB, debounce, status chip, offline, retry/backoff, conflict detection, version history, guest→account migration) | Implemented; cloud half needs Supabase. |
| Auth (email / international phone OTP → password, password login, passwordless code, recovery, remember device, sign-out others) | Implemented against Supabase Auth. **Phone OTP needs an SMS provider configured in Supabase. Passkeys are not available** (shown disabled). |
| Quotation workflow → reference `RQ-YYYY-XXXXXX` → dashboard → staff review → quotation → customer decision | Implemented (RLS + triggers verified by `npm run test:rls`); needs Supabase. |
| Admin area | Role-gated UI + server RLS. Generic list / JSON editors, status updates; audit log. A richer per-entity UI is future work. |
| Legal pages | Marked "Pending company approval"; content must come from NAJAH AI. |
| Engineering data | **Every component spec is empty** ("Pending verification"). Totals are shown only when all parts have verified data. |
| Photography / video | None supplied. Catalogue images are real renders of ROQIOT's own procedural models (`public/renders`). Media hub shows empty states; social links come from env vars. |

## Backend setup (Supabase)
See [`docs/BACKEND.md`](docs/BACKEND.md). Summary: create a project → `supabase db push` (applies `supabase/migrations`) → deploy `submit-inquiry` and set `TURNSTILE_SECRET_KEY` → set Auth options → add the public URL + anon key as GitHub Actions **variables** → grant the first admin role by SQL.

## Inquiries and public content

Visitors with a verified email can request a demonstration or submit an inquiry. The form returns a reference that staff can search for in the inquiry details. Guest submission requires the deployed Edge Function and Turnstile credentials. The Robots and Media pages read published entries from their Supabase tables; the Robots page also shows the repository’s concept and research entries. Publish factual listings from the staff panel once approved by NAJAH AI.

## Deployment
`.github/workflows/deploy.yml` runs typecheck, unit tests, RLS tests, builds and deploys to Pages. Enable **Settings → Pages → Source: GitHub Actions**. `scripts/postbuild.mjs` creates `404.html` (SPA fallback), `sitemap.xml` and `robots.txt`. For the custom domain set `VITE_BASE=/`, `VITE_SITE_URL=https://roqiot.najahai.com`, add a `CNAME` and DNS record.

## Layout
```
src/studio     3D engine: registry (component definitions), design (assembly logic), compat (validation/totals), store (undo/redo/autosave), persistence (IndexedDB + cloud), Viewport (R3F), StudioPage (UI)
src/pages      route pages (lazy-loaded)        src/content   catalogue / articles / projects / FAQ
src/lib        config, supabase client, auth, i18n (en complete; ar/fa shell strings + RTL), validation (zod)
supabase       migrations, edge function        scripts       logo processing, post-build, RLS check
```
Adding a component or robot family = add an entry to `PARTS` (sockets, attach types, families) — no engine changes. See [`docs/STUDIO.md`](docs/STUDIO.md).

## Security notes
Only the public Supabase URL and anon key reach the browser; service-role keys live only in Edge Function secrets. All authorisation is RLS in Postgres (client role checks are cosmetic). Designs are private by default. Rate limits: DB trigger on requests, IP-hash limit + Turnstile in the inquiry function, Supabase Auth rate limits (configure in dashboard). Supabase stores the **session token** in browser storage; passwords are never stored client-side.

## Known gaps / next steps
Verified component data and licensed GLB assets; true distance-based LOD (currently quality-tier LOD); end-to-end browser tests (Playwright) against a staging Supabase; richer admin UI; Arabic/Persian content translation; passkeys; account-deletion processing job; backups (enable Supabase PITR) and restore drills.
