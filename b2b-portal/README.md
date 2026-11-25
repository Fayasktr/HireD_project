# HireD B2B Corporate Portal (`b2b-portal`)

React 19 + TypeScript + Vite corporate mobility portal for B2B partners to book drivers, manage fleet vehicles, monitor live trips, inspect statements, and review trip history.

## Tech Stack

- **Framework:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4 + modular domain stylesheets
- **State & Data Fetching:** TanStack Query v5 (server state) + Zustand v5 (auth & toast client state)
- **Path Aliases:** `@/*` maps cleanly to `./src/*` (`tsconfig.app.json`, `vite.config.ts`, `vitest.config.ts`)
- **Testing & Linting:** Vitest, Testing Library (React), `oxlint`

## Getting Started

1. Install dependencies:
   ```powershell
   npm ci
   ```
2. Configure environment variables in `.env` (see `.env.example`):
   ```env
   VITE_API_BASE_URL=http://localhost:3000
   ```
3. Run the development server:
   ```powershell
   npm run dev
   ```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run lint` | Run `oxlint` across `src/` |
| `npm test` | Run Vitest unit and RTL component tests |

## Documentation

- [Section 4.8 Trip Categories Developer Guide](./docs/b2b-trip-categories-guide.md)
- [B2B Trip Categories API Specification](../docs/api/company/b2b-trip-categories.md)
- [B2B Dashboard API Specification](./docs/b2b-dashboard-api-specification.md)
- [Central B2B Company API Hub](../docs/api/company/README.md)
