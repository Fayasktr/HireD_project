# CodeCrew Monorepo AI Coding Agent Instructions (`AGENTS.md`)

> **Repository:** `CodeCrew` (HireD — Enterprise B2B Fleet & On-Demand Driver Logistics Platform)  
> **Product Requirements (PRD):** Always follow the Phase 2 PRD in [`agent.md`](./agent.md)  
> **Architecture:** Multi-package monorepo with dedicated rulebooks for Backend and Frontend.

---

## 1. Sub-Project Rulebooks (MANDATORY ROUTING)

Before inspecting or modifying any sub-project, you **MUST** read and follow its dedicated `AGENTS.md` and `GEMINI.md`:

| Target Area | Directory | Authoritative Rulebooks | Tech Stack Summary |
| :--- | :--- | :--- | :--- |
| **Backend API** | `backend/` | [`backend/AGENTS.md`](./backend/AGENTS.md)<br>[`backend/GEMINI.md`](./backend/GEMINI.md) | Node.js ESM, TypeScript 5.6, Express 4, Prisma 5, PostgreSQL, Zod `.strict()`, Vitest |
| **Admin Panel (Frontend)** | `admin-panel/` | [`admin-panel/AGENTS.md`](./admin-panel/AGENTS.md)<br>[`admin-panel/GEMINI.md`](./admin-panel/GEMINI.md) | React 19, TypeScript 6, Vite 8, Tailwind v4, TanStack Query v5, Zustand v5, Vitest + RTL |
| **B2B Portal (Frontend)** | `b2b-portal/` | [`admin-panel/AGENTS.md`](./admin-panel/AGENTS.md) | React 19, TypeScript 6, Vite 8, Tailwind v4, TanStack Query v5, RHF + Zod, Vitest |
| **Driver App (Flutter)** | `driver_app/` | [`.cursor/skills/hire-d-ui/SKILL.md`](./.cursor/skills/hire-d-ui/SKILL.md) | Flutter, Clean Architecture, Bloc + Riverpod + ChangeNotifier |

- **Scope isolation:** Only modify the sub-project(s) relevant to the user's request. Do not touch `driver_app/` unless explicitly requested.
- **Driver app UI:** Any new or changed driver-app screen, widget, dialog, or sheet **MUST** follow [`.cursor/skills/hire-d-ui/SKILL.md`](./.cursor/skills/hire-d-ui/SKILL.md). Do not invent colors, fonts, radii, or components outside that skill. API/backend asks from the driver app go in [`driver_app_api_issues.md`](./driver_app_api_issues.md) — do not change `backend/` unless the user asks.

---

## 2. Shared Monorepo Operating Principles

- **Always use the PRD first:** Consult [`agent.md`](./agent.md) (HireD Phase 2 PRD) before designing or implementing features, business rules, workflows, or RBAC permissions. Surface any `[Open]` or unconfirmed `[Decided]` PRD items to the user before assuming business behavior.
- **Always use Graphify when present:** If `graphify-out/` exists (at repo root or `backend/graphify-out/`), query the Graphify knowledge graph first for architecture, module relationships, symbol tracing, and impact analysis before broad manual searches.
- **Zero guessing:** Inspect existing schemas, DTO contracts, services, and tests before writing code.
- **Smallest complete change:** Solve the root cause with minimal, cohesive edits. Never leave `TODO` stubs or mock bypasses in production code.
- **Clean code comments:** Keep comments short and practical (e.g., `// get active drivers`). Never write verbose or explanatory AI-style comments.
- **Time standard:** Store timestamps in UTC (`TIMESTAMPTZ` / ISO 8601); format presentation and operational cutoffs (e.g., 8:00 PM night surcharge, 6:00 PM availability prompt) in IST (`UTC+05:30`).

---

## 3. Interactive Workflow

### New sessions without a specified task
Before inspecting or changing code, ask what the user wants to work on (backend, admin-panel, b2b-portal, feature, bug fix, refactor, or tests) and request a short description.

### When a task is already specified
1. Briefly restate the goal, read the target sub-project's `AGENTS.md`, and inspect only the relevant files (starting with Graphify when available).
2. If there are genuinely different architectural or behavioral approaches, present **2–3 concrete options** with a clear **(Recommended)** choice and trade-offs, then wait for the user's decision.
3. If the approach is already clear or specified by the user, proceed directly without artificial questions.
4. Always run the target sub-project's verification suite (`npm run lint && npm run build && npm test`) before declaring work complete.

---

## 4. Git & Secret Safety

- **Never commit or push secrets:** Never stage, commit, or push `.env`, `.env.*`, `secrets/`, private keys, certificates, service-account JSONs, API keys, passwords, or tokens. Always inspect `git status` and `git diff --staged` before committing.
- **Conventional Commits with mandatory scope:** `type(scope): short description` (e.g., `feat(trips): add outsourced share endpoint`, `feat(admin-panel): add approvals desk table`).
- **Never** push, force-push, amend, reset, or rewrite history without explicit user authorization.

---

## 5. Decision Priority

When goals conflict, prioritize in this order:
1. Security, RBAC & data/financial integrity
2. Correctness & agreed PRD requirements
3. Existing repository contracts & unidirectional architecture
4. SOLID principles & maintainability
5. Simplicity & minimal complexity
6. Performance & efficiency


## 6. Codex-Specific Engineering Instructions

When working with OpenAI Codex, read and follow
[`.codex/AGENTS.md`](./.codex/AGENTS.md) before inspecting
or modifying application code.

This supplementary rulebook defines:

- Graphify-first repository exploration.
- Ponytail-based anti-overengineering practices.
- Evidence-driven performance optimization.
- Backend and frontend performance standards.
- Context and token-efficient execution.
- Regression testing and benchmarking.

Use the installed `backend-performance` skill for
comprehensive performance audits and optimizations.

The supplementary rulebook must not override the PRD,
security requirements, business rules, existing architecture
or mandatory sub-project instructions.
