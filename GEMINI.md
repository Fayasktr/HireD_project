# Gemini & Antigravity Monorepo Instructions (`GEMINI.md`)

> **Master Monorepo Rulebook:** Always read and follow [AGENTS.md](./AGENTS.md) first.

---

## 1. Sub-Project Rulebook Routing (Read Before Coding)

Depending on which part of the stack the user's task touches, immediately read and follow the corresponding rulebook:

- **Backend (`backend/**`):** Read [backend/AGENTS.md](./backend/AGENTS.md) and [backend/GEMINI.md](./backend/GEMINI.md)
- **Frontend (`admin-panel/**` or `b2b-portal/**`):** Read [admin-panel/AGENTS.md](./admin-panel/AGENTS.md) and [admin-panel/GEMINI.md](./admin-panel/GEMINI.md)
- **Full-Stack Tasks:** Read both [backend/AGENTS.md](./backend/AGENTS.md) and [admin-panel/AGENTS.md](./admin-panel/AGENTS.md), implement and verify the backend contract first, then implement and verify the frontend against it.

---

## 2. Core Mandates Across All Apps
- **Always use the PRD** ([`agent.md`](./agent.md) and [`docs/prd/`](./docs/prd/)) for product requirements, business rules, and Phase 2 RBAC roles/responsibilities.
- **Use Graphify first** whenever `graphify-out/` exists in the repo or `backend/`.
- **Use `@` path aliases** (`@config/*`, `@shared/*`, `@modules/*` in `backend/`; `@/*` in `admin-panel/`) instead of deep `../../` relative imports.
- **Write real, high-signal tests** — never create false-positive tests or weaken assertions.
- **Never commit or push secrets** — keep `.env`, `secrets/`, keys, tokens, and credentials out of Git at all times.

---

## 3. Antigravity Execution & Communication Style
- **Inspect before editing:** Read target files and surrounding context before making changes.
- **Batch independent work:** Run parallel reads/searches in one turn and chain verification commands (`npm run lint && npm run build && npm test`) inside the active sub-project directory.
- **Short code comments:** Keep comments short and practical (e.g., `// validate tenant ownership`) — never write verbose AI-style commentary.
- **Clickable file links:** Reference files using basenames (e.g., `[AGENTS.md](file:///.../AGENTS.md)`).
