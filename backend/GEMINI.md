# Backend Gemini & Antigravity Instructions (`backend/GEMINI.md`)

> **Primary Backend Rulebook:** Always read and follow [backend/AGENTS.md](./AGENTS.md) and root [AGENTS.md](../AGENTS.md).

## 1. Core Backend Mandates
- **Always use the PRD** ([`../agent.md`](../agent.md) and [`../docs/prd/`](../docs/prd/)) for product requirements, business rules, and RBAC roles/responsibilities before implementing.
- **Use Graphify first** whenever `graphify-out/` exists at repo root or `backend/graphify-out/`.
- **Use `@` path aliases** (`@config/*`, `@shared/*`, `@modules/*`) instead of deep `../../` relative imports across both `src/` and `tests/`.
- **Write real, high-signal tests** — never create false-positive tests or weaken assertions.
- **Never commit or push secrets** — keep `.env`, `secrets/`, keys, tokens, and credentials out of Git at all times.

## 2. Execution & Verification Discipline
- **Inspect before editing:** Read target files, Prisma schema, and surrounding context before making changes.
- **Batch independent work:** Run parallel reads/searches in one turn and chain verification commands (`npm run lint && npm run build && npm test`) inside `backend/`.
- **Short comments only:** Keep comments brief and direct (e.g., `// validate tenant ownership`) — no verbose AI-style explanations.
