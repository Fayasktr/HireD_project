# Frontend AI Coding Agent Instructions (`admin-panel/AGENTS.md`)

> **Repository:** `CodeCrew` (HireD — Enterprise B2B Fleet & On-Demand Driver Logistics Platform)  
> **Scope:** `admin-panel/` (Staff Operations & Finance Console) & `b2b-portal/` (Corporate Partner Portal)  
> **Product Requirements (PRD):** Always follow the Phase 2 PRD in [`../agent.md`](../agent.md) and specifications in [`../docs/prd/`](../docs/prd/)  
> **Monorepo Root Rules:** Also follow [`../AGENTS.md`](../AGENTS.md)

---

## 1. Operating Principles

- **Production-grade UX, correctness, and security first** — never leave broken states, unhandled loading/error states, mock bypasses, or `TODO` placeholders.
- **Smallest complete change** — solve the root cause with minimal, cohesive edits. Avoid unrelated refactoring or styling churn.
- **Zero guessing** — always inspect existing feature modules, API service contracts, types, and backend DTOs before writing frontend code.
- **Always use the PRD** — consult [`../agent.md`](../agent.md) and [`../docs/prd/`](../docs/prd/) for Phase 2 roles (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`), `canViewPrices` gating, region scoping, maker-checker workflows, and UI requirements.
- **Always use Graphify when present** — if `graphify-out/` exists, query it first for component relationships, API usage, and impact analysis.
- **Clean code comments** — keep comments brief and direct (e.g., `// mask price fields when canViewPrices is false`). Never write verbose AI-style explanations.

---

## 2. Frontend Ground Truth (`admin-panel/` & `b2b-portal/`)

- **Framework & Build:** React 19, TypeScript 6, Vite 8 (ESM `"type": "module"`)
- **Styling & Icons:** Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React (`lucide-react`), Inter variable font
- **Routing:** React Router v7 (`react-router-dom`)
- **Server & Client State:** TanStack Query v5 (`@tanstack/react-query`) for server state/caching; Zustand v5 (`zustand`) for client/session state
- **HTTP & Forms:** Axios (`axios` in `admin-panel`), React Hook Form + Zod (`b2b-portal`)
- **Maps & Charts:** `@vis.gl/react-google-maps`, `leaflet` / `react-leaflet`, `recharts`
- **Testing:** Vitest + React Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`) + MSW (`msw`)
- **Time Standard:** Render operational dates, schedules, and 8 PM night-rate cutoffs in IST (`UTC+05:30`).

### Verification Commands (run inside `admin-panel/` or `b2b-portal/`)
- Lint: `npm run lint` (`eslint .` in `admin-panel`, `oxlint` in `b2b-portal`)
- Type-check & Build: `npm run build` (`tsc -b && vite build`)
- Tests: `npm test` (`vitest run`)

---

## 3. Architecture, Directory Structure & Imports

### Directory Layout (`admin-panel/src/`)
Follow the established PascalCase top-level feature architecture in `admin-panel/src/`:
```text
admin-panel/src/
├── App/                  # App shell, router configuration, route guards, providers
├── Components/           # Shared, reusable presentational UI components
├── Config/               # Environment & app constants
├── Features/             # Domain feature modules (Approvals, Auth, B2B, Dashboard,
│   └── <FeatureName>/    #   Drivers, Invoices, Notifications, Orders, Payroll,
│       ├── Components/   #   Profile, Regions, Reports, Telemetry, Trips)
│       ├── Hooks/        # Feature-specific React Query & UI hooks
│       ├── Pages/        # Route-level page views
│       ├── Services/     # Typed API client calls for this feature
│       └── Types/        # TypeScript interfaces matching backend DTOs
├── Hooks/                # Cross-feature hooks
├── Lib/                  # Shared HTTP client (Axios interceptors), formatters, utils
├── Services/             # Shared API services
├── Store/                # Zustand stores (auth session, role/region context, UI state)
├── Styles/               # Global Tailwind & theme tokens
└── Test/                 # MSW handlers, test setup, render helpers
```
*(In `b2b-portal/src/`, follow its existing lowercase folder convention: `components/`, `pages/`, `services/`, `hooks/`, `store/`, `types/`, `utils/`.)*

### Import Conventions
- In `admin-panel/`, always use the `@/*` path alias (`@/Features/...`, `@/Components/...`, `@/Lib/...`, `@/Store/...`) instead of deep `../../` relative paths.
- Use `./` only for sibling files inside the same feature subfolder.
- Respect `verbatimModuleSyntax: true` in `tsconfig.app.json` — always use `import type { ... }` for type-only imports so `tsc -b` succeeds with zero errors.

---

## 4. Component Design, State & RBAC Rules

### Separation of Concerns
- **Pages & Feature Containers:** Coordinate query hooks, URL search params/filters, and permission checks.
- **Presentational Components:** Pure props-in, callbacks-out. No direct Axios calls or hardcoded store reads inside leaf UI components.
- **API Services:** All HTTP requests go through the configured API client in `Lib/` or `Services/` (with credentials/auth headers and typed response unwrapping). Never call raw `fetch` with hardcoded `localhost` URLs inside components.
- **Server State vs. Client State:**
  - Use **TanStack Query** (`useQuery`, `useMutation`, `queryClient.invalidateQueries`) for all API data fetching and mutations.
  - Use **Zustand** only for synchronous client state (authenticated user profile, active region filter, theme/sidebar state). Never duplicate server list data in Zustand.

### Phase 2 RBAC, Price Visibility & Maker-Checker UI
- **6 Staff Roles:** Enforce role-based navigation and action visibility for `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, and `LEAD_HEAD`.
- **Price Visibility (`canViewPrices`):** Hide or mask client fares, price charts, and commercial split columns when the logged-in staff member lacks price-view permissions (`canViewPrices === false` for roles gated by price visibility).
- **Maker-Checker UX:**
  - When a non-Admin staff member submits a gated change (Price Chart, Credit Limit, Outsourced Share, Offline/Backdated Trip), clearly display the **`Pending Approval`** state and toast feedback.
  - Disable the **Approve / Reject** buttons when `requestedById === currentUser.id` (with a clear tooltip explaining that self-approval is prohibited).
- **Complete UI States:** Every data view must handle loading skeletons/spinners, empty states, error banners with retry, and disabled/loading states on mutation buttons to prevent double submission.

### File Size & Cohesion Limits
- **Components & Pages (`*.tsx`):** target 80–220 lines (split sub-components, modals, or table columns above ~300 lines).
- **Hooks & Services (`*.ts`):** target 40–150 lines (split above ~250 lines).
- **Hard rule:** Never pack multiple complex modals, tables, and API definitions into a single 500+ line `.tsx` file.

---

## 5. Frontend Testing Standards (Zero False-Positive Tests)

- **User-centric testing:** Use React Testing Library queries (`getByRole`, `getByLabelText`, `findByText`) and `userEvent` interactions rather than testing implementation details.
- **Real contract assertions:** Mock network boundaries with MSW (or typed service spies) and assert actual rendered DOM updates, form validation errors, RBAC button disabling, and query parameters sent to the API.
- **Must fail on real regressions:** Breaking a role guard, validation rule, or mutation payload must cause the test to fail.

---

## 6. Frontend Definition of Done

1. **Inspect** backend DTO contracts and existing feature components before editing.
2. **Implement** types (`import type`), API service methods, React Query hooks, and accessible UI components.
3. **Test** happy paths, loading/error states, validation, and RBAC/maker-checker guards.
4. **Verify** inside `admin-panel/` (or `b2b-portal/`):
   - `npm run lint` passes with 0 errors
   - `npm run build` (`tsc -b && vite build`) passes with 0 errors
   - `npm test` (`vitest run`) passes with 0 regressions
