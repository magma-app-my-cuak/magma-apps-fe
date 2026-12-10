# Security (Frontend & Next.js BFF)

## Input, Rendering & File Uploads
- Treat all user input, URL params, headers, cookies, and API responses as untrusted; parse and validate with a strict schema (e.g., Zod) before use.
- Rely on React's default text escaping (`{value}`). Avoid `dangerouslySetInnerHTML` (sanitize with DOMPurify only if approved), and never use `eval()` or `new Function()`.
- Validate URLs in `href`, `src`, and redirects (`callbackUrl`, `router.push()`, `redirect()`): allow only safe internal paths or `https:` / `http:` / `mailto:`, and block `javascript:` / `data:` URIs (prevents XSS & Open Redirect, OWASP A01/A03).
- Add `rel="noopener noreferrer"` on external `target="_blank"` links.
- **Authenticated uploads only:** Never expose file upload UI or upload Route Handlers without authentication. Validate allowed extensions, MIME types, and max file size in both UI and Route Handlers; reject unsafe filenames (`../`) and never render uploaded SVG/HTML inline on the same origin.

## Secrets, Env & Deployment
- Never commit secrets, API keys, tokens, or passwords in source code or Git history. Keep `.env*` in `.gitignore`, maintain `.env.example` with placeholder values only (`!.env.example`), and never put secrets in `NEXT_PUBLIC_*`.
- Serve online demos and production over **HTTPS**, set `Secure` on cookies, and load all API calls, map tiles, and external assets over `https://` (no mixed content, OWASP A02).
- Keep `package-lock.json` reviewed, run `npm audit` after adding/updating dependencies, and attach the latest scan output in `README.md` (OWASP A06).

## Auth, Admin & Family GPS Privacy (Find My CUAK)
- Forward backend `Authorization: Bearer <token>` server-side via Next.js BFF Route Handlers using `HttpOnly`, `Secure` (production), `SameSite=Lax` (or `Strict`) cookies (see `.agents/docs/api.md`). Do not store tokens in `localStorage` or `sessionStorage`, and clear sessions immediately on logout or `401` (OWASP A07).
- Enforce authentication and authorization checks in server boundaries (Route Handlers, Server Actions, Server Components) for all protected/admin pages and endpoints. Never rely on client-side checks, hidden UI, or unallowlisted request fields, and guard sensitive forms against double-submit / handle `429` rate limits (OWASP A01/A04).
- Never expose exact GPS coordinates, invite codes, tokens, or PII in URL query strings, `console` logs, or cached responses (`Cache-Control: no-store, no-cache, must-revalidate, private` on private routes, OWASP A09).
- Return generic, user-friendly error messages without leaking stack traces, internal URLs, or secrets (OWASP A09).

## Hardening & Request Integrity (OWASP A05, A08, A10)
- **Next.js config & headers (A05):** Set `poweredByHeader: false`, restrict `images.remotePatterns` to trusted hostnames (never `**`), disable debug/mock routes in production, and apply baseline security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `Content-Security-Policy`) in `next.config.ts` while preserving existing Next.js options.
- **CSRF & third-party scripts (A08):** Keep Next.js Server Action origin checks intact, verify `Origin`/`Referer` on cookie-authenticated Route Handlers, avoid explicit wildcard CORS with credentials, and pin versions + SRI (`integrity`) if external scripts are required.
- **SSRF prevention (A10):** Never pass raw user-supplied URLs to server-side `fetch()` or Axios; bind all server clients to allowlisted `https:` base URLs from server environment variables.
- Ask before changing authentication, authorization, or security-sensitive behavior.
