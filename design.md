# CUAK Command Center — Design System

> High-clarity operational emergency dashboard on a cool light canvas, anchored by **Signal Orange** for priority action and **Plus Jakarta Sans** for fast, unambiguous Indonesian UI reading.

**Theme:** light (desktop-first operational console, `1280px+`, responsive down to mobile/tablet)
**Antislop Dials:** `ENERGY 2 / RHYTHM 1 / MOTION 1` — authoritative, scannable, calm under pressure; subtle transitions only, respecting `prefers-reduced-motion`.

## Brand Identity & Core Colors

| Role | Name | Hex | CSS Token | Usage & Contrast Notes |
|---|---|---|---|---|
| **Primary Brand** | Signal Orange | `#ec652b` | `--color-primary` | Active nav accent, primary brand highlight, focus ring, Siaga/priority badges, filled primary controls using **Obsidian (`#12161e`)** text (`5.58:1` AA). |
| **Primary AA / Hover** | Ember Orange | `#b83d0a` | `--color-primary-strong` | Filled primary button background with **Pure White (`#ffffff`)** text (`5.66:1` AA), hover state for `#ec652b`, and orange text on light surfaces (`5.66:1` on white). |
| **Primary Tint** | Warm Apricot | `#fff4ee` | `--color-primary-soft` | Active sidebar item tint, selected filter pill fill, soft warning callout surface (pair with `#b83d0a` text, `5.24:1` AA). |
| **Structural Ink** | Indigo Navy | `#111a4a` | `--color-navy` | Top-level headings, table headers, secondary solid controls (`16.53:1` on white), and dark-accent contrast. |
| **Deep Dark** | Obsidian | `#12161e` | `--color-obsidian` | High-contrast text on `#ec652b` buttons/chips (`5.58:1` AA) and primary dark icons. |
| **Body Ink** | Slate Ink | `#3b3e47` | `--color-ink` | Primary body text, table cells, and form values (`10.68:1` on white). |
| **Muted Ink** | Steel | `#5b5f6a` | `--color-muted` | Secondary metadata, helper text, and timestamps (`6.38:1` on white, `5.91:1` on canvas). |
| **Canvas** | Cloud Canvas | `#f6f6f8` | `--color-canvas` | App shell background separating cards without heavy shadows. |
| **Surface** | Pure White | `#ffffff` | `--color-surface` | Cards, data tables, sidebar, topbar, modals, and map overlay panels. |
| **Border** | Silver Lining | `#e3e4e8` | `--color-border` | Hairline `1px` borders for cards, inputs, dividers, and table rows. |

## Semantic Status Tokens (Disaster & Family Safety)

Never communicate status by color alone. Always pair each token with an explicit Indonesian text label and a distinct icon.

| State / Hazard Level | Foreground | Soft Surface | Meaning |
|---|---|---|---|
| **Aman Terkonfirmasi / Normal** | `#167e6c` | `#ecfdf5` | Check-in valid or Level I Normal (`4.96:1` on white, `4.71:1` on soft surface). |
| **SOS Aktif / Awas (Level IV)** | `#b91c1c` | `#fef2f2` | Active SOS request or Level IV Awas (`6.47:1` on white, `5.91:1` on soft surface). |
| **Siaga (Level III) / Prioritas** | `#b83d0a` | `#fff4ee` | Level III Siaga or urgent operator attention (`5.66:1` on white, `5.24:1` on soft surface). |
| **Belum Konfirmasi / Waspada (II)** | `#b45309` | `#fffbeb` | Unconfirmed check-in, expired check-in, or Level II Waspada (`5.02:1` on white, `4.84:1` on soft surface). |
| **Lokasi Basi / Offline / Unknown** | `#475569` | `#f1f5f9` | Stale GPS (>30 min), unavailable location, or failed MAGMA feed (`7.58:1` on white, `6.92:1` on soft surface). |

## Typography

- **Primary Sans:** **Plus Jakarta Sans** via `next/font/google` (`--font-jakarta-sans`), weights `400`, `500`, `600`, `700`. Chosen for clear diacritics, modern geometric legibility in dense Indonesian tables, and warm institutional clarity.
- **Monospace:** **JetBrains Mono** (or `Geist Mono`) via `next/font/google` (`--font-mono`), weight `400`, `500`. Used strictly for GPS coordinates, timestamps (`WIB/WITA/WIT`), batch IDs, masked phone numbers, and `tabular-nums` KPI counters.

### Type Scale

| Role | Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| `display-kpi` | `28px–32px` | `700` | `1.15` | Overview KPI counters (`tabular-nums`). |
| `page-title` | `22px–24px` | `700` | `1.2` | Page headings (`Dashboard`, `Monitoring`, `Broadcast`). |
| `section-title` | `16px–18px` | `600` | `1.3` | Card headers, map panel titles, modal headers. |
| `body` | `14px` | `400–500` | `1.5` | Table data, form controls, SMS editor, body copy. |
| `caption` | `12px` | `500` | `1.4` | Timestamps, GPS accuracy labels, status pills, filter labels. |

## Layout, Spacing & Shapes

- **Shell Architecture (PRD Section 8):**
  - Left **Sidebar** (`240px` desktop, collapsible drawer on smaller viewports) linking `/dashboard`, `/monitoring`, `/families`, `/broadcast` (plus `/broadcast/history` P1 and `/analysis` P2 only when implemented).
  - Sticky **Topbar** (`64px` height) with global **Wilayah Filter** (Kabupaten/Kota -> Kecamatan), last-refresh timestamp, manual refresh button, operator identity, and Logout action.
  - **Main Area:** `24px` outer padding, `16px–20px` grid gap, `16px–20px` card padding.
- **Border Radius:**
  - `8px` for cards, buttons, inputs, modals, and map overlays.
  - `6px` for table badges and inner chips.
  - `9999px` reserved strictly for compact status pills (`Aman`, `SOS`, `Basi`).
- **Elevation:** Flat `1px solid #e3e4e8` borders by default; reserve subtle shadow (`0 1px 3px rgba(17, 26, 74, 0.08)`) for map floating panels, dropdowns, and confirmation modals.
- **Touch & Interaction Targets:** Minimum `44px` height for primary/secondary buttons, sidebar items, and map zoom/filter controls; visible `2px` `#ec652b` focus-visible outline on all interactive elements.

## Component Rules

- **Primary Button:** Background `#ec652b` with `#12161e` text (`5.58:1` AA) **or** `#b83d0a` with `#ffffff` text (`5.66:1` AA), font-weight `600`, `8px` radius, `min-h-11`. Never pair two solid primary buttons side by side.
- **Secondary / Outline Button:** `#ffffff` fill, `1px solid #e3e4e8` border (hover `#111a4a` border), `#111a4a` text.
- **Danger / Confirm SOS or Broadcast Modal Button:** `#b91c1c` fill with `#ffffff` text (`6.47:1` AA) for irreversible actions such as confirming SMS batch dispatch.
- **Map & Overlay Panels:** Keep map legends, MAGMA source timestamps, and `[SIMULASI]` demo banners opaque (`#ffffff` or `rgba(255,255,255,0.95)`) with `1px solid #e3e4e8` border so map tiles never reduce text contrast.
- **Empty, Loading, Error & Stale States:** Every data widget must render skeleton loading, honest empty state, non-destructive error banner (never fabricating `0` counts on fetch failure), and explicit stale/offline badges.

## Tailwind v4 `@theme` Mapping (`app/globals.css`)

```css
@theme inline {
  --color-primary: #ec652b;
  --color-primary-strong: #b83d0a;
  --color-primary-soft: #fff4ee;
  --color-navy: #111a4a;
  --color-obsidian: #12161e;
  --color-ink: #3b3e47;
  --color-muted: #5b5f6a;
  --color-canvas: #f6f6f8;
  --color-surface: #ffffff;
  --color-border: #e3e4e8;

  --color-status-safe: #167e6c;
  --color-status-safe-soft: #ecfdf5;
  --color-status-sos: #b91c1c;
  --color-status-sos-soft: #fef2f2;
  --color-status-warn: #b45309;
  --color-status-warn-soft: #fffbeb;
  --color-status-stale: #475569;
  --color-status-stale-soft: #f1f5f9;

  --font-sans: var(--font-jakarta-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, monospace;
}
```
