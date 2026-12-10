# Git Conventions

## Commit Messages
Use Conventional Commits when the project/team follows this convention:

```text
feat: add family hazard map view
fix: handle expired bearer session in route handler
docs: update api and security guidelines
refactor: extract magma response normalizer
test: add hazard radius distance tests
chore: update dependencies
```

## Rules
- Keep each commit focused on one logical change.
- Review diffs before committing.
- Never commit `.env*` files (except `.env.example` with placeholder values only), private keys, credentials, `node_modules/`, `.next/`, `out/`, `build/`, or other generated build output.
- Do not commit unintended `package-lock.json` changes unless dependencies were intentionally added, removed, or updated.
- Do not force-push shared branches.
- Do not commit or push unless asked or explicitly approved.
- The developer remains responsible for reviewing AI-generated changes.
