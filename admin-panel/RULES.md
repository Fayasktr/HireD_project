---
description: SOLID rules for CodeCrew React frontends (feature folders + React Query)
globs: "{admin-panel,b2b-portal}/**/*.{ts,tsx}"
alwaysApply: false
---

# Frontend SOLID (React + TypeScript)

Apply when changing React apps that use `Features/<Name>/{Pages,Components,Hooks,Api,Types}`, shared `Components/Ui`, and `Lib/Http`. Stack assumptions: React Query for server state, Axios (or shared HTTP client) for API calls.

## S — Single Responsibility

| Layer | Owns | Does not own |
|-------|------|----------------|
| **Page** | Route layout, compose hooks + sections | Raw Axios, complex business formulas |
| **Component** | One UI concern (table, modal, form section) | Fetching, cache invalidation, auth policy |
| **Hook** (`Use*`) | One data/interaction concern (query, mutation, form state) | JSX markup, HTTP client construction |
| **Api** (`*Api.ts` / `Endpoints.ts`) | HTTP calls + response typing | UI toasts, React Query keys, JSX |
| **Types / Schemas** | DTOs, Zod/form schemas | Side effects |

- Prefer small presentational components + feature hooks over a 500-line page that fetches, maps, and renders everything.
- Shared UI (`Components/Ui`) stays dumb: props in, events out — no feature API imports.

## O — Open/Closed

- Extend UI via composition (slots, children, render props, variant props) — avoid editing a mega component for every new screen variant.
- Add features as new `Features/<Name>` folders; do not dump unrelated logic into an existing feature’s page.
- Column/action configs and status → label/color maps as data/lookup tables, not growing `switch` blocks inside JSX.
- Shared HTTP error mapping / auth interceptors live in `Lib/Http` — do not copy Axios error handling into every `*Api.ts`.

## L — Liskov Substitution

- Components that share a prop contract (e.g. `Modal` / table row actions) must honor required props and behavior; optional overrides must not break parents.
- Do not reuse a component for a different domain by silently ignoring half its props or changing semantic meaning of fields.
- Hooks used as drop-in replacements (e.g. list query hooks) must return a consistent shape (`data`, `isLoading`, `error`, …).

## I — Interface Segregation

- Props: pass only what the child needs. Prefer narrow props over a single `data={entireQueryResult}` god object when the child uses 2 fields.
- Prefer several focused hooks (`useOrderList`, `useRejectOrder`) over one `useOrdersEverything`.
- Context: keep contexts small (auth session vs theme vs feature filters). Do not put the whole app state in one Context.
- Avoid forcing consumers to mock large unused surfaces.

## D — Dependency Inversion

- UI depends on **abstractions**: hooks and Api modules — not on concrete Axios instances created inside components.
- Pages/Components call hooks; hooks call `Features/.../Api`; Api uses shared `Lib/Http/Client`.
- Do not call `axios` or `fetch` inside JSX components/pages when a feature Api + hook already exists (or should).
- Inject or import from shared HTTP/auth utilities; do not hardcode base URLs, token keys, or toast side effects deep in presentational components.
- For testability, keep pure mappers/formatters in `Utils` / `Lib` with no React imports.

## Feature folder checklist (agents must pass)

1. New screen → correct `Features/<Name>` slice; shared chrome in `Components/Layout` or `Components/Ui`.
2. Server state via React Query hooks; mutations invalidate the right keys in the hook, not in random components.
3. Api module has no JSX; component has no raw HTTP.
4. Forms: schema + UI separated; submit handler in hook or thin page handler calling a mutation hook.
5. No god page/component: extract table/modal/metrics when the file mixes unrelated UI + data orchestration.

## Anti-patterns (reject / refactor)

- Page with Axios + React Query + huge JSX + business rules
- Copy-pasted `axios.isAxiosError` / toast / auth redirect in every Api file
- Prop drilling of entire query client or session when a hook/context already exists
- Fat Context that mixes auth, filters, and unrelated feature state
- Presentational `Ui` button/input importing a feature Api