# AGENTS.md - Find My CUAK Web Application Rules

## Project Overview
- **Find My CUAK (Cek, Update, Amankan Keluarga)** web application: the integrated family disaster monitoring and coordination center complementing the mobile app (GPS sharing & emergency check-in) and official **MAGMA Indonesia** geological hazard data (volcanic eruptions, earthquakes, tsunamis, and landslides).
- Tech stack: **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Turbopack**, and **Axios** for backend/API integration.
- Follow the actual dependencies, scripts, configuration (`next.config.ts` with `cacheComponents: true` and `partialPrefetching: true`), and lockfile in this repository.
- Inspect the existing codebase before making changes.

## Guidelines
Read the relevant guide before making changes:
- `.agents/docs/architecture.md` - App Router & feature-first folder structure for Find My CUAK.
- `.agents/docs/nextjs.md` - Server vs Client Components, caching rules, Route Handlers, and client-only map components.
- `.agents/docs/api.md` - Axios setup, Bearer token BFF flow, and external API integrations (MAGMA & others).
- `.agents/docs/security.md` - OWASP Top 10, secret handling, upload/admin auth, and family GPS/PII privacy.
- `.agents/docs/typescript.md` - TypeScript strictness, Next.js 16 types, and naming conventions.
- `.agents/docs/styling.md` - Tailwind CSS v4, responsive UI, Next.js media/link usage, and emergency-grade accessibility.
- `.agents/docs/git.md` - Git and Conventional Commit conventions.

Always follow `.agents/docs/security.md` for authentication, family location/PII, API proxy, or any security-sensitive changes.

## Development Workflow
- Make the smallest change that satisfies the request.
- Reuse existing components, domain helpers, and patterns.
- Do not add dependencies or introduce a new architecture without a clear reason.
- Preserve existing behavior unless a change is requested.
- Ask before destructive changes, deleting files, deploying, changing auth/security boundaries, or other irreversible operations.

## Verification
Run relevant checks before reporting work as complete. Never claim a check passed without running it:
- `npm run lint`
- `npx tsc --noEmit`
- `npm run build`
- `npm audit` (whenever adding or updating dependencies)

## Communication
- Explain significant changes and why they are needed.
- Report which files changed and which checks were run.
- Ask rather than guess when requirements or backend/external API contracts are ambiguous.
- Prefer the simplest maintainable solution.

## UI Implementation Rules
- Use reusable React components and TypeScript types consistent with the existing architecture.
- Include loading, empty, error, disabled, and stale/offline states where relevant (especially for live maps, family statuses, and hazard feeds).
- Follow accessibility practices: semantic HTML, keyboard navigation, visible focus indicators, WCAG AA contrast, and never communicate hazard or safety status by color alone.
- Do not replace the established visual direction with a generic template or introduce unrelated UI elements.

<!-- antislop:start -->
## antislop
For UI, copywriting, accessibility, mobile layout, or code comments work, use the installed `/antislop` skill (core) and load the matching task skill as needed:
- UI / visual: `antislop-ui`
- Copy & text: `antislop-copywriting`
- Accessibility / human: `antislop-human`
- Mobile / responsive: `antislop-layoutmobile`
- Code comments: `antislop-code`

If a `DESIGN.md` exists in the repository, read it as visual direction before designing or building UI. Resolve the antislop usage mode (`during` or `after`) per `/antislop` rules before starting UI work.
<!-- antislop:end -->
