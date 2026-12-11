# Architecture & Folder Structure - Find My CUAK

This web application is the **family monitoring and disaster coordination center** for **Find My CUAK (Cek, Update, Amankan Keluarga)**, built with **Next.js 16 App Router** (root `app/` directory, no `src/` folder, path alias `@/*` mapped to `./*`).

## Recommended Feature-First Structure

```text
app/
├── (auth)/                   # Public authentication routes
│   ├── login/page.tsx
│   └── register/page.tsx
├── (dashboard)/              # Authenticated monitoring & coordination shell
│   ├── layout.tsx            # Shared app shell (nav, family switcher, alert bar)
│   ├── page.tsx              # Family overview + active hazard summary
│   ├── map/page.tsx          # Interactive family GPS + MAGMA hazard zone map
│   ├── family/page.tsx       # Private family groups, members, invite/join management
│   ├── alerts/page.tsx       # Personalized geological hazard feed
│   └── emergency/page.tsx    # Emergency check-in, SOS coordination, status log
├── api/                      # Next.js Route Handlers (BFF layer)
│   ├── auth/                 # login, logout, refresh, me (HttpOnly cookie <-> Bearer)
│   ├── family/               # Authenticated proxy to backend family/location endpoints
│   └── ...                   # Additional BFF/proxy routes (e.g., magma/, external APIs)
├── globals.css               # Tailwind CSS v4 entry (@import "tailwindcss"; & @theme)
├── layout.tsx                # Root HTML layout, fonts, global metadata
├── loading.tsx               # Root loading fallback
├── error.tsx                 # Root error boundary ("use client")
└── not-found.tsx             # 404 page
features/                     # Domain-scoped modules (co-locate components, hooks, services, types)
├── auth/                     # Login/register forms, session helpers
├── family/                   # Group management, member roster, safety check-in cards
├── map/                      # Client-only GIS map, family markers, hazard overlays/radii
├── hazards/                  # MAGMA feeds (volcano, earthquake, tsunami, landslide) & risk cards
└── emergency/                # Safety confirmation controls, urgent status escalation UI
components/
├── ui/                       # Reusable UI primitives shared across 2+ features
└── layout/                   # Shared layout chrome (Header, Sidebar, MobileNav, AlertBanner)
lib/
├── api/                      # Axios clients (client.ts, server.ts, external/*, errors.ts)
├── auth/                     # Server-side cookie & session guard helpers
├── geo/                      # Coordinate validation, distance & hazard-proximity calculations
└── validation/               # Zod schemas shared across forms and Route Handlers
hooks/                        # Cross-feature client hooks (e.g., usePolling, useOnlineStatus)
types/                        # Cross-feature domain types (GeoPoint, SafetyStatus, HazardType)
public/                       # Static assets served directly (map marker icons, logos, manifest)
```

## Placement Rules
- Keep `app/` routes thin: route files compose layouts, load server data, define metadata, and wire loading/error states. Place domain UI and logic inside `features/<domain>/`.
- Co-locate feature-specific components, hooks, services, and types inside their feature folder (for example `features/map/components/HazardMap.tsx`, `features/family/services/familyService.ts`).
- Keep each source file (`.ts`, `.tsx`, `.css`) at a maximum of 400 lines. When a file exceeds 400 lines, split it by responsibility inside `features/<domain>/` (sub-components, custom hooks, service functions, validation schemas, or types) or extract shared logic to `lib/` and `components/ui/`.
- Only promote a component to `components/ui/`, a hook to `hooks/`, or a type to `types/` when it is reused across multiple features.
- Keep all HTTP/Axios instances in `lib/api/`. Never import `axios` directly inside presentational components.
- Keep geospatial calculations (coordinate bounds, Haversine distance, hazard zone proximity checks) as pure, testable functions in `lib/geo/`.
- Keep global styles and Tailwind CSS v4 `@theme` tokens in `app/globals.css`.
- Use the `@/*` import alias configured in `tsconfig.json` instead of deep relative paths (`../../../`).
- Create folders incrementally when a feature actually needs them; do not pre-create empty placeholder folders.

## Component & React Rules
- Default to **Server Components**. Add `"use client"` only at interactive leaves (map canvas, real-time refresh/polling, interactive filters, forms, modals).
- Isolate browser-only map/GIS libraries (such as Leaflet or MapLibre) inside `features/map/` with `"use client"` and load them via `next/dynamic(..., { ssr: false })`.
- Use function components and follow the Rules of Hooks.
- Use stable `key` values when rendering lists (use member IDs, group IDs, or MAGMA event IDs, never array indexes for dynamic lists).
- Do not mutate React state directly and avoid unnecessary `useEffect` chains.
- Always design and implement `loading`, `empty`, `error`, and `stale/offline` states; during geological emergencies, last-known location timestamps and degraded network feedback are essential.

## Component Example

```tsx
import type { SafetyStatus } from "@/types/family";

interface MemberStatusCardProps {
  name: string;
  status: SafetyStatus;
  lastUpdatedLabel: string;
  locationLabel: string;
}

export function MemberStatusCard({
  name,
  status,
  lastUpdatedLabel,
  locationLabel,
}: MemberStatusCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{name}</h2>
        <span className="text-xs font-medium">{status}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{locationLabel}</p>
      <p className="mt-1 text-xs text-slate-500">Terakhir diperbarui: {lastUpdatedLabel}</p>
    </article>
  );
}
```

