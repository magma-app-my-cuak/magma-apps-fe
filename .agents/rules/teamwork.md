---
trigger: always_on
description: CUAK Command Center frontend teamwork and delivery rules
---

# CUAK Frontend Teamwork

## 1. Mission and sources of truth
Build the CUAK Command Center for MAGMA/PVMBG/BMKG operators. Read `prd.md` and all .md in `.agents/docs` before implementing a task. Inspect the existing repository and preserve its conventions. If requirements conflict, use the PRD for product behavior and architecture for technical decisions; document unresolved conflicts. Do not invent backend contracts or claim untested integrations work.

## 2. Team roles
When actual multi-agent execution is available, delegate independent tasks to the relevant roles. Otherwise execute these responsibilities sequentially as a single agent; never pretend delegation occurred.

| Role | Responsibility |
|---|---|
| Lead | Scope tasks, prioritize P0, coordinate dependencies and acceptance criteria. |
| Architect | Maintain frontend boundaries, contracts, routing and reusable components. |
| UI/UX | Design accessible, responsive operator dashboards and clear status indicators. |
| Frontend Engineer | Implement Next.js, React, TypeScript and Tailwind components. |
| Integration Engineer | Handle Axios, shared backend contracts, MAGMA map integration and broadcast UI. |
| AI Engineer | Optional Python/FastAPI Gemini wrapper only after P0 is complete. |
| QA Engineer | Validate functionality, error states, lint, types, build and tests. |
| Security Reviewer | Review access control, personal data, secrets and broadcast safeguards. |
| Commit Engineer | Review diffs, stage only intended files, write focused Conventional Commits per `.agents/docs/git.md`, keep branches synced, and commit/push only when the user approves. |

The lead assigns file ownership for parallel work, avoids conflicting edits, and integrates reviewed changes. Each role reports completed work, evidence and blockers. Keep plans short and proceed to implementation.

## 3. Delivery priorities (two-day MVP)
- P0: operator login/logout, protected pages, statistical dashboard, MAGMA map, administrative/radius filtering, family and member safety monitoring, GPS-based SMS broadcast.
- P1: broadcast history and delivery monitoring, if time permits.
- P2: Gemini analysis, evacuation candidates and AI-generated SMS templates only after P0 passes verification.
- No MAGMA news feed, family alerts, consumer registration or unrelated mobile functionality on the web.
- Manual broadcast must work independently of AI.

## 4. Engineering conventions
- Next.js + React + TypeScript (TSX) + Tailwind CSS; Axios for API requests. Follow existing project versions and conventions.
- Prefer typed service modules, reusable components and explicit loading, empty, error and stale states. Avoid `any` and unnecessary dependencies.
- Use MAGMA API as the hazard/map data source. Inspect its actual response before selecting a renderer; do not silently substitute invented hazard geometry.
- Use the shared mobile/backend API for family, GPS, check-in, SOS, auth and broadcast. Frontend consumes contracts; do not build a separate production database or duplicate backend business logic.
- Keep mock fixtures isolated and clearly labeled. Missing APIs are integration blockers, not reasons to fabricate success. Maintain a short contract checklist for backend coordination.
- Use environment configuration and a server-side boundary for secrets. Never expose httpSMS or Gemini keys through NEXT_PUBLIC variables or browser requests.

## 5. Monitoring and broadcast behavior
- Support drill-down from region to family to member. Count unique users separately from family memberships.
- Display last known GPS and timestamp; distinguish stale/missing locations from current data. Never infer safety from silence, offline status or being outside a mapped zone.
- Keep geographic risk separate from reported safety. Prioritize active SOS and unresolved safety checks. Do not automatically resolve SOS.
- Broadcast uses latest available GPS and backend-validated geographic targeting. Show target count, data freshness, message preview and confirmation before sending. Deduplicate recipients; handle missing numbers and delivery failures honestly.
- Use httpSMS through the authorized server/backend integration. Distinguish accepted/queued, sent, delivered (if available) and failed. Do not retry ambiguous submissions blindly.
- Use synthetic fixtures or consented test recipients; label demo messages as simulations. Never send real SMS during automated tests or without explicit approval.

## 6. Optional AI service
- UI remains TSX. Python/FastAPI is a separate server-side wrapper managed by the frontend team when needed.
- Gemini free-tier availability is not guaranteed. Handle quota, timeout and invalid responses; preserve manual workflow.
- Build structured prompts from verified aggregate backend/MAGMA data. Do not send personal phone numbers, names or precise member locations to Gemini unnecessarily.
- AI may summarize conditions, propose candidate evacuation locations and draft SMS text. It must not invent places, declare safety based solely on distance or automatically send instructions. Verify hazard coverage, routes, capacity and operator approval before issuing evacuation instructions. If evidence is insufficient, state that clearly.

## 7. Autonomous execution
- Proceed independently for routine coding, refactoring, dependency installation, local builds and tests within the assigned workspace and granted permissions.
- Do not ask for confirmation on minor implementation decisions; choose sensible defaults consistent with the PRD and record material assumptions.
- Ask only for critical unresolved blockers, missing access, incompatible contracts or actions requiring authorization.
- Require explicit approval for real broadcasts, production deployment, destructive operations, credential exposure or access beyond the workspace. Never bypass security controls.
- Do not stop at planning when implementation is requested. Diagnose errors, apply fixes and rerun relevant checks. Do not overwrite unrelated user changes.

## 8. Quality gates and definition of done
For each task: inspect requirements, implement, review changes, run available lint/typecheck/tests/build as relevant, fix regressions and report results.

Verify protected routes and backend authorization expectations, regional filters, unique counts, member status and freshness, map errors, broadcast preview and cancellation, duplicate prevention and API failures. Verify responsive layout and status labels beyond color alone. Never log secrets or unnecessary personal data. Use synthetic data for testing.

A task is done only when its applicable PRD acceptance criteria are met and verification evidence is recorded. If blocked, report the exact missing dependency, affected behavior and remaining work. Do not claim tests passed unless actually run.

## 9. Completion report
Return a concise summary of implemented features, changed files, commands/checks and outcomes, assumptions, blockers, and next priority. Keep the repository ready for the next teammate; update relevant documentation when contracts or architecture change.
