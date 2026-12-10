# Next.js 16 App Router Conventions

This repository runs **Next.js 16** with **App Router**, **React 19**, **Turbopack**, `cacheComponents: true`, and `partialPrefetching: true` (see `next.config.ts`).

## Server Components vs Client Components
- Files under `app/` are **Server Components by default**. Keep server-only Axios calls, auth cookie reads, and private environment variables on the server.
- Add `"use client"` at the top of a file only when it uses React state/effects/context, event handlers, or browser APIs (`window`, geolocation, map/GIS libraries).
- Push `"use client"` boundaries down to leaf components so layouts and static shells stay on the server.
- Never import server-only modules (such as `lib/api/server.ts` or `lib/api/external/*`) into Client Components.

## App Router Files & Async APIs
- Follow App Router file conventions: `layout.tsx`, `page.tsx`, `loading.tsx`, `error.tsx` (must be `"use client"`), `not-found.tsx`, and `route.ts`.
- Always `await` dynamic request APIs: `params`, `searchParams`, `cookies()`, and `headers()`.
- Use `Metadata` or `generateMetadata()` for page titles and descriptions.
- Use `next/link` (`<Link>`) for internal navigation, `next/image` for images, and `next/font` for web fonts.

## Caching Rules (`cacheComponents: true`)
- **NEVER cache private or user-specific family data** (family member GPS locations, emergency check-ins, private group rosters, user sessions).
  - Fetch private data dynamically per request inside `<Suspense fallback={...}>` boundaries.
  - Set `Cache-Control: no-store, no-cache, must-revalidate, private` on all private Route Handlers (`app/api/auth/**`, `app/api/family/**`).
- **Public MAGMA Indonesia hazard data** (volcano alert levels, recent earthquakes, tsunami/landslide advisories) may use short-lived server caching (`"use cache"` with a short `cacheLife` or Route Handler revalidation) to reduce upstream load and improve resilience, while always surfacing the last-updated timestamp in the UI.
- Always wrap dynamic sections in `<Suspense>` so the monitoring shell streams immediately while live family/hazard data loads.

## Route Handlers (`app/api/**/route.ts`)
- Use Route Handlers as the **Backend-for-Frontend (BFF)** layer:
  1. Exchange login/refresh responses from the backend for `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
  2. Read the cookie server-side and forward `Authorization: Bearer <token>` to the Find My CUAK backend via Axios (`lib/api/server.ts`).
  3. Proxy and normalize external APIs (such as **MAGMA Indonesia** and other third-party APIs) server-side via `lib/api/external/*` to avoid browser CORS errors, protect credentials, and prevent SSRF.
- Validate all incoming payloads and query parameters with Zod before calling upstream services.
- Always return explicit HTTP status codes and clean JSON error bodies without stack traces.

## Client-Only GIS & Map Components
- Interactive map libraries (Leaflet, MapLibre, Mapbox) depend on browser DOM APIs and fail during SSR.
- Keep map components inside `features/map/` with `"use client"` and import them dynamically:

```tsx
"use client";

import dynamic from "next/dynamic";

export const FamilyHazardMap = dynamic(
  () => import("./HazardMapCanvas").then((mod) => mod.HazardMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-[480px] w-full animate-pulse rounded-xl bg-slate-200" />
    ),
  }
);
```

