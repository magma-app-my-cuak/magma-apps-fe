# API Integration - Find My CUAK

Standardizes **all HTTP integrations** (Find My CUAK backend and external APIs such as MAGMA Indonesia, BMKG, geocoding, etc.) on **Axios** via a Next.js BFF layer.

## Structure (`lib/api/`)
- `lib/api/client.ts` — browser Axios client targeting `/api` (`withCredentials: true`).
- `lib/api/server.ts` — server-only Axios helper targeting `process.env.BACKEND_API_URL` and attaching `Authorization: Bearer <token>` from the `HttpOnly` session cookie.
- `lib/api/external/` — server-only external API clients sharing one factory (`createExternalClient`) for third-party providers.
- `lib/api/errors.ts` — shared `ApiError` normalizer (`axios.isAxiosError`).

## Auth & Proxy Flow
- **BFF Auth (`app/api/auth/*`):** Login/refresh Route Handlers exchange credentials with the backend and store tokens in `HttpOnly`, `Secure` (production), `SameSite=Lax` cookies; never store tokens in `localStorage`/`sessionStorage`. *(If direct browser-to-backend Bearer calls are explicitly approved as a fallback, keep short-lived tokens in memory only.)*
- **External APIs (`app/api/*`):** Proxy third-party APIs on the server to prevent CORS errors, protect API keys, enforce timeouts, and avoid SSRF.

## Rules
- Place domain service functions in `features/<domain>/services/`; never import `axios` inside UI components.
- Keep upstream URLs, API keys, and tokens in server-only `process.env.*` (never `import.meta.env.VITE_*`, never `NEXT_PUBLIC_*` for secrets/private URLs).
- Bind every server/external Axios client to an allowlisted `https:` `baseURL` (in production) and finite `timeout` (default `10000` ms); never pass raw user-supplied URLs to Axios.
- Explicitly type request/response DTOs, validate external payloads (e.g., Zod), and return safe, user-friendly error messages without leaking tokens, internal URLs, or stack traces.
- Set `Cache-Control: no-store, no-cache, must-revalidate, private` on auth and user/family Route Handlers; handle `loading`, `success`, `empty`, `error`, and `stale/offline` UI states.
- Follow documented API contracts; never invent endpoints or response fields.

## Pattern

```ts
// lib/api/client.ts (browser -> /api)
export const apiClient = axios.create({ baseURL: "/api", withCredentials: true, timeout: 10000 });

// lib/api/external/createExternalClient.ts (server -> any 3rd-party API)
export function createExternalClient(baseURL: string | undefined, envName: string, headers: Record<string, string> = {}) {
  if (!baseURL) throw new Error(`Missing ${envName}`);
  const url = new URL(baseURL);
  if (url.protocol !== "https:" && process.env.NODE_ENV === "production") throw new Error(`${envName} must use HTTPS`);
  return axios.create({ baseURL: url.toString().replace(/\/$/, ""), headers: { Accept: "application/json", ...headers }, timeout: 10000 });
}
```
