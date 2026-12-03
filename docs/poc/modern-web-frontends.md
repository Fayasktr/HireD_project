# HireD Architectural Specification — Modern React 19 Web Frontends (Admin Panel & B2B Portal)

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-013` |
| **Title** | Modern React 19 Web Frontends: Feature-Based Command Center & Layered B2B Portal |
| **Version** | `2.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Frontend Engineers, Principal Architects, QA Engineers |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`admin-panel/package.json`](../../admin-panel/package.json), [`b2b-portal/package.json`](../../b2b-portal/package.json) |
| **Cross-References** | [`poc-overview-and-strategy.md`](./poc-overview-and-strategy.md), [`rate-limiting-and-rbac-governance.md`](./rate-limiting-and-rbac-governance.md) |

---

## 1. Architectural Rationale: Right-Sized Frontend Topologies

HireD serves two distinct web audiences with tailored frontend architectures on a shared modern React 19 toolchain:

| Dimension | `admin-panel/` (Operations Command Center) | `b2b-portal/` (Corporate Partner Portal) |
| :--- | :--- | :--- |
| **Architecture** | Feature-based (`src/Features/<Domain>/` owning `Api/`, `Hooks/`, `Pages/`, `Components/`, `Types/`) | Layer-based (`pages/`, `hooks/`, `services/`, `store/`) with domain-grouped `components/` |
| **Core Stack** | React 19 (`19.2.8`), TypeScript, Vite 8, Tailwind CSS v4 | React 19 (`19.2.8`), TypeScript, Vite 8, Tailwind CSS v4 |
| **Server & Client State** | TanStack Query v5 + Zustand v5 + Axios | TanStack Query v5 + Zustand v5 + React Hook Form + Zod |
| **Testing & Linting** | Vitest + React Testing Library (`500+` tests), ESLint | Vitest + React Testing Library, `oxlint` |

---

## 2. Key Engineering Invariants

1. **Strict Server-State Separation:** API data, caching, and background invalidation are managed by TanStack Query v5 rather than duplicating server entities in global stores.
2. **Zero-Flash Auth & RBAC Guards:** Protected routes block rendering during session restoration (`checking` state) and enforce role/permission gates before mounting sensitive views.
3. **End-to-End Contract Alignment:** Form schemas (Zod) and query parameters align strictly with backend `.strict()` validation contracts.
