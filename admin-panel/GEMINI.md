# Frontend Gemini & Antigravity Instructions (`admin-panel/GEMINI.md`)

> **Primary Frontend Rulebook:** Always read and follow [admin-panel/AGENTS.md](./AGENTS.md) and root [AGENTS.md](../AGENTS.md).

## 1. Core Frontend Mandates
- **Always use the PRD** ([`../agent.md`](../agent.md) and [`../docs/prd/`](../docs/prd/)) for Phase 2 workflows, 6 staff roles, `canViewPrices` gating, region scoping, and maker-checker UI rules.
- **Use `@/*` path aliases** (`@/Features/...`, `@/Components/...`, `@/Lib/...`, `@/Store/...`) in `admin-panel/` and always use `import type` for TypeScript type imports (`verbatimModuleSyntax`).
- **Keep server state in TanStack Query** and client/session state in Zustand — never hardcode API URLs or call raw `fetch` inside components.
- **Write high-signal RTL/Vitest tests** — test real user interactions, DOM output, and RBAC guards.

## 2. Execution & Verification Discipline
- **Inspect before editing:** Check matching backend routes/DTOs in `backend/` and existing components in `src/Features/` before making changes.
- **Batch independent work:** Run parallel file reads/searches in one turn and chain verification commands (`npm run lint && npm run build && npm test`) inside `admin-panel/` (or `b2b-portal/`).
- **Short comments only:** Keep comments brief and direct (e.g., `// disable approve button for maker`) — no verbose AI-style commentary.
