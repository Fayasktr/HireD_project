# Gemini & Antigravity Agent Instructions (`GEMINI.md`)

> **Primary Rulebook:** Always read and follow [AGENTS.md](./AGENTS.md) as the single source of truth for this repository. Every architectural, SOLID, security, import, testing, and Git rule in `AGENTS.md` is mandatory.

This file provides short **Antigravity / Gemini-specific operating rules** on top of `AGENTS.md`.

---

## 1. Follow `AGENTS.md` First
- Treat [AGENTS.md](./AGENTS.md) as authoritative; never override or contradict it.
- Keep all code edits inside `backend/` unless explicitly asked otherwise.
- Always follow its core mandates:
  - **Always use the PRD** (`agent.md` and `docs/prd/`) for product requirements, business rules, and RBAC roles/responsibilities before implementing.
  - **Use Graphify first** whenever `graphify-out/` exists in the repo or `backend/`.
  - **Use `@` path aliases** (`@config/*`, `@shared/*`, `@modules/*`) instead of deep `../../` relative imports.
  - **Write real, high-signal tests** — never create false-positive tests or weaken assertions.
  - **Never commit or push secrets** — keep `.env`, `secrets/`, keys, tokens, and credentials out of Git at all times.

## 2. Antigravity Tooling & Execution Discipline
- **Inspect before editing:** Read target files and surrounding context before making changes.
- **Batch independent work:** Run parallel reads/searches in one turn and chain related verification commands (`npm run lint && npm run build && npm test`) inside `backend/`.
- **Background tasks:** Never poll background commands or subagents in a loop — wait for completion notifications.
- **Artifacts:** Use markdown artifacts only for complex multi-step plans or deep audits; reply directly in chat for routine tasks.
- **File links:** Reference files with clickable markdown links using basenames (e.g., `[response.util.ts](file:///.../response.util.ts#L10-L25)`).

## 3. Code & Communication Style
- Keep responses concise, direct, and grounded in verified command output.
- Keep code comments short and practical (e.g., `// validate tenant ownership`) — no verbose AI-style commentary.
- Always run `backend/` verification commands before declaring a task done.
