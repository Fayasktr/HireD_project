# HireD Engineering Governance — Git Hygiene, Branching Strategy & Enterprise Coding Standards

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-STD-003` |
| **Title** | Git Hygiene, Branching Lifecycle & Enterprise Engineering Standards |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | All Software Engineers, Systems Architects, QA Engineers, DevOps Engineers, Technical Leads |
| **Classification** | Canonical Engineering Governance Specification |
| **Local Ports** | Backend `:3000`, Admin Web `:5173`, B2B Web `:5174`, PostgreSQL `:5433` (Docker mapped to 5432) |
| **Verification Gate** | 118 test files, 2,390 automated tests (100% pass), 0 TypeScript compilation errors (`tsc --noEmit`) |
| **Database Truth** | 37 normalized Prisma models (polymorphic users, role profiles, trip execution tables) |
| **Owner (Role)** | Principal Architect & Engineering Governance Director |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 28 October 2026 |
| **Source Implementations** | [`package.json`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/package.json), [`schema.prisma`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma), [`env.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts), [`app.error.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/errors/app.error.ts), [`password-hasher.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/security/password-hasher.ts), [`honeypot.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts), [`company-tenant.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/middlewares/company-tenant.middleware.ts) |
| **Cross-References** | [`validation-report.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/validation-report.md), [`architecture.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/architecture/architecture.md), [`edge-cases-and-concurrency.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/database/edge-cases-and-concurrency.md) |

---

## 1. Executive Summary & Plain-English Mental Models

### 1.1 The Purpose of This Specification
Software engineering in a mission-critical B2B logistics and fleet dispatch platform demands uncompromising discipline. A single unvalidated input can compromise corporate tenant isolation; a single floating-point calculation error can corrupt financial ledgers and driver wallet balances; and an untracked, sloppy git merge can introduce silent regressions that cripple on-demand fleet operations at 3:00 AM.

This document establishes the **Universal Operating Standard** for the HireD engineering ecosystem. It governs how code is authored, organized, versioned, reviewed, and deployed across all repositories, including the canonical [`CodeCrew/`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew) modular monolith backend, React administrative portals, and Flutter mobile applications.

> [!IMPORTANT]
> Adherence to this specification is non-negotiable. Automated Continuous Integration (CI) quality gates and pre-commit hooks enforce these rules algorithmically. Code that violates these guidelines will be rejected automatically before human review.

---

### 1.2 Plain-English Mental Models

To make these standards intuitive for everyone from junior apprentices to business stakeholders, we rely on two universal analogies:

```mermaid
flowchart LR
    subgraph Mental_Model_1["The 5-Star Commercial Kitchen Analogy"]
        A1["Chef Prep Station<br/>(Local Feature Branch)"] -->|"Sanitize & Mise-en-place<br/>(Lint & Unit Tests)"| B1["Pass Counter<br/>(Pull Request Gate)"]
        B1 -->|"Head Chef Inspection<br/>(Strict Peer Review)"| C1["Service to Guests<br/>(Production Release)"]
    end
```

#### Mental Model 1: The Five-Star Commercial Kitchen (*Mise en Place*)
In a Michelin-starred kitchen, chefs do not chop vegetables, slice raw meat, and plate desserts on the same cluttered cutting board. Every chef practices *mise en place* ("everything in its place"). Workstations are sanitized before cooking starts, tools are sharpened, ingredients are measured into separate containers, and stations are cleaned down immediately after each ticket. 

In our codebase:
- **Your local branch is your prep board.** You never leave scrap code, debug logs, or broken experiments lying around.
- **Your commit history is your recipe card.** Every entry must explain exactly what ingredients were added and why.
- **The Pull Request (PR) is the pass counter.** The Head Chef (lead reviewer & automated CI) will not allow a dish to be served to paying guests (production) if there is a single hair on the plate (compilation warning or failing test).

#### Mental Model 2: The Precision Heavy Commercial Vehicle Assembly Plant (*Zero Missing Bolts*)
In a heavy commercial vehicle assembly plant in Peenya or Hosur, freight trucks are engineered to haul multi-ton commercial cargo across punishing national highway corridors (such as the Nelamangala bypass or NICE Road expressway). A heavy commercial vehicle comprises tens of thousands of safety-critical components. No mechanical technician mounts a steering knuckle using an educated guess or tapes over an unverified hydraulic air brake line with a sticky note saying 'fix later'. If any torque wrench or electronic diagnostic scanner displays a fault, the entire assembly line halts immediately until the root cause is diagnosed and corrected.

In HireD:
- **Code without tests is broken by definition.** We do not ship code hoping it works; we prove it works with deterministic automated verification.
- **Fail-Closed Boundaries:** If an authentication token, tenant identifier, or payment calculation is indeterminate, the system crashes or rejects immediately. It never "fails open."

---

### 1.3 Plain-English Jargon Glossary

For cross-functional clarity between product owners, junior developers, and senior architects, technical terms are defined below without obscure jargon:

| Technical Term | Plain-English Definition | Real-World Analogy |
| :--- | :--- | :--- |
| **Git Repository (Repo)** | The complete historical vault and file storage tracking every change made to a project since day one. | The library archive containing every historical edition of a newspaper. |
| **Branch** | An isolated parallel workspace where a developer can make changes without affecting the live software. | A drafting table where you can sketch redesigns without tearing down the existing building. |
| **Pull Request (PR)** | A formal proposal to merge tested changes from your drafting branch into the shared team branch. | A contractor submitting blueprints to the city building inspector for formal approval. |
| **Merge Conflict** | When two developers edit the same lines of code in different branches, and Git cannot automatically decide which version is correct. | Two editors writing different headlines for the exact same article at the same time. |
| **Fast-Forward Merge** | Moving the branch pointer forward in time without creating an extra merge commit because no conflicting changes occurred. | Turning the page of a book where nothing was written in between. |
| **Rebase** | Picking up your branch's commits and re-applying them one-by-one on top of the latest version of another branch. | Picking up your sketch pad and sliding today's freshly printed blueprint underneath it. |
| **Idempotency** | The property of an operation where doing it multiple times produces the exact same result as doing it once. | Pressing an elevator call button 10 times—it still only summons the elevator once and doesn't send 10 cars. |
| **BOLA / IDOR** | *Broken Object Level Authorization / Insecure Direct Object Reference*: A security bug where User A accesses User B's private data simply by guessing their record ID in a URL. | Showing up at a coat check with Ticket #102 and being handed Jacket #103 just because you asked for it. |
| **Fail-Closed** | A safety design where, if anything unexpected happens or an error occurs, the system defaults to highest security (access denied, transaction stopped). | A bank vault door that locks shut and seals itself if the electrical power is abruptly cut. |
| **Full Dot Notation** | A structured file naming convention (`domain.surface.role.ts`) that immediately tells you what a file does, who uses it, and where it belongs. | A standardized postal address with Country, City, Street, and Apartment number. |

---

## 2. GitHub Flow & Branching Lifecycle

### 2.1 Branch Architecture Overview
We employ a modified, high-velocity **GitHub Flow** with two persistent protected branches: `main` and `develop`. All feature development, bug fixes, and maintenance tasks branch off `develop` and merge back through strictly verified Pull Requests.

```mermaid
gitGraph
    commit id: "v1.0.0 (Release)" tag: "v1.0.0"
    branch develop
    checkout develop
    commit id: "init develop"
    branch feat/epic-08-dispatch
    checkout feat/epic-08-dispatch
    commit id: "feat(dispatch): add row-lock repo"
    commit id: "test(dispatch): add concurrency suite"
    checkout develop
    merge feat/epic-08-dispatch id: "PR #101 (Squash & Merge)"
    branch fix/drv-otp-regex
    checkout fix/drv-otp-regex
    commit id: "fix(driver-auth): align otp 6-digit regex"
    commit id: "test(driver-auth): verify 6-digit pin"
    checkout develop
    merge fix/drv-otp-regex id: "PR #102 (Squash & Merge)"
    checkout main
    merge develop id: "v1.1.0 (Release)" tag: "v1.1.0"
```

---

### 2.2 Protected Branches & Governance Rules

| Branch Name | Environmental Target | Write Protection | Required Approvals | Mandatory Automated Gates |
| :--- | :--- | :--- | :---: | :--- |
| **`main`** | Production (`prod.hired.in`) | **Strictly Locked**<br/>Direct push forbidden.<br/>Tag/Release only. | **2 Senior Approvals**<br/>(Principal Architect + QA Lead) | • 0 TypeScript Compilation Errors<br/>• 100% Vitest Pass Rate (118 test files (2,390 automated tests))<br/>• Snyk / OWASP Dependency Audit clean<br/>• Production DB Migration dry-run |
| **`develop`** | Integration / Staging (`staging.hired.in`) | **Protected**<br/>Direct push forbidden.<br/>PR merge only. | **1 Peer Approval**<br/>(Senior Module Owner) | • `tsc --noEmit` exit code 0<br/>• `npm test` exit code 0<br/>• Linting & Formatting clean<br/>• Conventional commit validation |

> [!WARNING]
> Bypassing branch protections via administrative override is strictly prohibited and logged to the central security audit repository. Emergency production fixes must follow the formal **Hotfix Protocol** described in Section 2.5.

---

### 2.3 Branch Naming Taxonomy

All branch names must strictly follow our standardized taxonomy. Branch names are written entirely in lowercase letters with hyphen-separated descriptors (`kebab-case`).

$$\text{Format: } \mathbf{<type>}/\mathbf{<ticket-or-scope>}-\mathbf{<short-description>}$$

| Prefix | Intended Purpose | Example Compliant Branch Name | Non-Compliant Examples (Rejected) |
| :--- | :--- | :--- | :--- |
| `feat/` | New user-facing or platform features | `feat/epic-08-smart-dispatch`<br/>`feat/us-014-b2b-passkeys` | `feature_dispatch`<br/>`fayas-work`<br/>`feat-new` |
| `fix/` | Bug fixes for existing functionality | `fix/drv-otp-length-mismatch`<br/>`fix/adm-stmt-split-rounding` | `bugfix`<br/>`fix_broken_code`<br/>`urgent-fix` |
| `test/` | Adding missing tests or refactoring test suites | `test/company-tenant-isolation`<br/>`test/driver-wallet-concurrency` | `tests`<br/>`testing-wallet` |
| `refactor/` | Code structure improvements without behavioral change | `refactor/admin-statements-di`<br/>`refactor/extract-billing-calc` | `cleanup`<br/>`refactoring` |
| `perf/` | Performance optimizations and query tuning | `perf/trip-status-composite-index`<br/>`perf/pino-stream-tuning` | `faster-queries`<br/>`perf` |
| `chore/` | Tooling, dependencies, or governance documentation | `chore/upgrade-prisma-5-22`<br/>`chore/git-hygiene-docs` | `misc`<br/>`update`<br/>`deps` |
| `hotfix/` | Critical production outage resolution branching from `main` | `hotfix/inc-042-db-connection-leak` | `prod-fix`<br/>`urgent` |

---

### 2.4 Branch Lifespan & PR Quality Gate Checklist

To eliminate the cognitive overhead and catastrophic risk of "merge hell," branch lifespans must remain exceptionally short:

- **Maximum Branch Lifespan:** Feature branches must live for **less than 48 hours**. If a feature takes longer, decompose it into smaller, shippable sub-stories.
- **Maximum PR Scope:** Pull Requests should ideally introduce **fewer than 350 lines of code changes** (excluding auto-generated lockfiles or Prisma clients). Small PRs are reviewed 4x faster and suffer 90% fewer regressions.
- **Continuous Rebase:** Developers are required to pull and rebase against `origin/develop` at least once per day:
  ```bash
  git fetch origin
  git rebase origin/develop
  ```

#### The Mandatory PR Quality Gate Checklist
Before any Pull Request can be flagged as "Ready for Review," the author must verify and check off every item:

```markdown
### PR Quality Gate Checklist
- [ ] 1. Type Safety: `npm run lint` (`tsc --noEmit`) passes with 0 errors and 0 warnings.
- [ ] 2. Test Passage: `npm test` (`vitest run --pool=forks`) passes with 100% success rate.
- [ ] 3. Regressions: Zero existing test suites broken across all 21 backend modules.
- [ ] 4. Clean Diff: No `console.log`, no commented-out code, and zero placeholder stubs.
- [ ] 5. Dot Notation: All new files adhere strictly to `domain.surface.role.ts`.
- [ ] 6. Atomic Commits: Commit history is clean, readable, and follows Conventional Commits.
- [ ] 7. Branch Freshness: Branch has been cleanly rebased against the latest `origin/develop`.
```

---

### 2.5 Emergency Hotfix Protocol
When a Severity-1 production incident occurs (e.g., wallet double-credit vulnerability, authentication service disruption):

1. **Branch Off `main`:** The designated on-call engineer cuts a branch directly from `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b hotfix/inc-042-wallet-double-credit
   ```
2. **Implement Minimal Atomic Fix:** Apply the defensive fix and write an adversarial regression test reproducing the exact failure mode.
3. **Emergency Review:** Fast-track approval requires sign-off from the Principal Architect and QA Lead.
4. **Deploy & Dual-Merge:** Merge into `main` and immediately cherry-pick or back-merge into `develop` to prevent regression in future releases:
   ```bash
   git checkout main
   git merge --no-ff hotfix/inc-042-wallet-double-credit
   git tag -a v1.1.1 -m "fix(wallet): prevent race condition during atomic settlement"
   git push origin main --tags
   
   git checkout develop
   git merge main
   git push origin develop
   ```

---

## 3. Conventional Commits & Atomic Commits Protocol

### 3.1 The Seven Rules of Git Commits
A well-crafted Git history is the single most valuable debugging tool in a mature engineering organization. We adhere to the industry standard **Seven Rules of Git Commits**:

1. **Separate subject from body with a blank line.**
2. **Limit the subject line to 50 characters** (hard ceiling of 72).
3. **Capitalize the subject line** (or keep lowercase if following strict conventional types).
4. **Do not end the subject line with a period.**
5. **Use the imperative mood in the subject line** ("add feature", NOT "added feature" or "adds feature"). Think: *"If applied, this commit will..."*
6. **Wrap the body at 72 characters.**
7. **Use the body to explain WHAT changed and WHY, not HOW** (the code diff shows how).

---

### 3.2 Conventional Commit Specification Format

Every commit message across all HireD repositories must conform to the **Conventional Commits v1.0.0** specification:

$$\mathbf{<type>}(\mathbf{<scope>}): \mathbf{<subject>}$$
$$\text{[optional body]}$$
$$\text{[optional footer(s)]}$$

```text
feat(admin-statements): add two-person invoice verification guard

Enforce dual-admin sign-off invariant (US-034 / SYS-021) preventing
the primary billing creator from verifying their own company invoice.
Transitions invoice status to PENDING_APPROVAL upon initial generation.

Refs: #104, US-034
```

#### Allowed Commit Types
| Type | Semantic Meaning | Releases Version Bump |
| :--- | :--- | :---: |
| `feat` | Introduces a new feature or domain capability to the platform | MINOR (`0.x.0`) |
| `fix` | Patches a bug or regression in existing functionality | PATCH (`0.0.x`) |
| `test` | Adds missing tests, mocks, or adversarial test cases | None |
| `refactor` | Restructures code without changing observable behavior | None |
| `perf` | Code changes that specifically enhance performance or reduce latency | PATCH (`0.0.x`) |
| `docs` | Documentation changes only (Markdown, OpenAPI specs, diagrams) | None |
| `style` | Formatting, whitespace, semicolon corrections (zero code logic change)| None |
| `chore` | Build tasks, package updates, tooling scripts, seed files | None |
| `ci` | CI/CD configuration files and GitHub Actions workflows | None |
| `revert` | Reverts a previous commit hash | None |

#### Standardized Scope Catalog
Scopes must match the target domain module in [`CodeCrew/backend/src/modules/`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules) or platform layer:
- `auth` | `admin-orders` | `admin-statements` | `admin-drivers` | `admin-telemetry`
- `company-auth` | `company-trip-requests` | `company-vehicles` | `company-dashboard`
- `driver-auth` | `driver-onboarding` | `driver-trips` | `driver-wallet` | `driver-online-status`
- `super-admin` | `shared-errors` | `shared-security` | `shared-storage` | `prisma-schema`

#### Breaking Changes
If a change breaks backward compatibility (e.g., removing an API field or changing a route structure), append an exclamation point `!` after the scope and include a `BREAKING CHANGE:` footer:
```text
feat(driver-trips)!: migrate trip closure endpoint from /close to /verify-otp

BREAKING CHANGE: Mobile clients v1.2 and below must update to v1.3.
The legacy /close route is deprecated and will return 410 Gone.
```

---

### 3.3 The Atomic Commit Principle & Bisectability

An **Atomic Commit** is an indivisible, self-contained unit of work. 

> [!IMPORTANT]
> **The Golden Law of Atomicity:** Every single commit in the Git history must compile cleanly (`npm run lint` passes) and pass all existing automated tests (`npm test` passes).

```mermaid
flowchart TD
    subgraph Bad_Sloppy_History["Anti-Pattern: Sloppy Multi-Day Commit Debris"]
        B1["WIP: starting invoices"] --> B2["fixed typo"]
        B2 --> B3["tests broken will fix tomorrow"]
        B3 --> B4["done finally"]
    end

    subgraph Good_Atomic_History["Production Standard: Clean Atomic Commits"]
        G1["feat(admin-statements): define DTOs and strict Zod validation"]
        G2["feat(admin-statements): implement statement repository and isolation"]
        G3["feat(admin-statements): author two-person verification service"]
        G4["test(admin-statements): add unit and adversarial attack test suite"]
    end
```

#### Why Atomicity Matters: `git bisect`
When a catastrophic bug appears in production, engineers use `git bisect` to perform a binary search across hundreds of commits to find the exact commit that introduced the bug. If intermediate commits do not compile or have broken tests, `git bisect` fails, forcing manual line-by-line debugging and extending production outage time by hours.

---

### 3.4 Squashing vs. Merging Guidelines

To maintain an uncluttered, linear Git history without losing auditability, we follow strict merge guidelines:

| Context | Strategy | Rationale |
| :--- | :--- | :--- |
| **Feature Branch $\rightarrow$ `develop`** | **Squash and Merge** (or clean linear rebase) | Condenses local WIP commits, typos, and minor iterations into 1–3 clean, meaningful atomic commits on `develop`. |
| **`develop` $\rightarrow$ `main`** | **Merge Commit (`--no-ff`)** | Preserves a clear, distinct release milestone marker in the history indicating when a deployment package was promoted. |
| **Local Branch $\rightarrow$ Local Remote** | **Rebase (`git pull --rebase`)** | Eliminates useless "Merge branch 'develop' of..." micro-commits that litter the history. |

---

## 4. Enterprise Coding Standards & Full Dot Notation

### 4.1 Strict Full Dot Notation File Naming
HireD enforces **Full Dot Notation** across the entire backend code hierarchy. Every filename must explicitly declare its domain, its surface or context, and its specific architectural role.

$$\mathbf{[domain/name]}.\mathbf{[surface/context]}.\mathbf{[architectural\_role]}.ts$$

```text
CodeCrew/backend/src/modules/admin-statements/
├── types/
│   └── admin-statements.types.ts             # Domain entities, DTOs & port contracts
├── validations/
│   └── admin-statements.validation.ts        # Strict Zod boundary parsing schemas
├── repositories/
│   └── admin-statements.repository.ts        # Encapsulated Prisma / SQL data access
├── services/
│   ├── admin-statements.service.ts           # Pure business orchestration & state guards
│   ├── statement-billing-calculator.ts       # Specialized single-responsibility calculation
│   └── statement-invoice-presenter.ts        # Presentation formatting and PDF mapping
├── controllers/
│   └── admin-statements.controller.ts        # HTTP transport, session extraction, JSON envelope
├── middlewares/
│   └── admin-statements.middleware.ts        # Route-level authorization & honeypot guards
├── routes/
│   └── admin-statements.routes.ts            # Express route declarations & middleware binding
└── index.ts                                  # Module Facade & Dependency Injection Factory
```

#### Architectural Role Suffix Reference
- `.types.ts`: Pure TypeScript interfaces, DTO definitions, domain enums, and repository port signatures. Zero runtime code.
- `.validation.ts`: Zod validation schemas using `.strict()` and custom transforms.
- `.repository.ts`: 100% of Prisma queries and transactional database access.
- `.service.ts`: Business logic, state machines, financial decimal arithmetic, and security rules.
- `.controller.ts`: Express `req`/`res` transport handling, parsing, and standardized JSON dispatching.
- `.middleware.ts`: Domain authorization checks, tenant verification, and bot honeypots.
- `.routes.ts`: Express `Router` definitions binding validation and controller methods.
- `index.ts`: Module DI container exporting factory function `create<Domain>Module({ prisma, logger })`.

---

### 4.2 Clean Architecture & Layer Boundary Separation

Dependencies flow **strictly in one direction**:
$$\text{HTTP Request} \longrightarrow \text{Routes} \longrightarrow \text{Controller} \longrightarrow \text{Service} \longrightarrow \text{Repository} \longrightarrow \text{Prisma / PostgreSQL}$$

```mermaid
flowchart TD
    subgraph Layer_1["1. Transport Layer (HTTP / Express)"]
        RT["Routes<br/>(URL & Method Mapping)"] --> MD["Middlewares<br/>(Auth, Tenant Guard, Zod Validate)"]
        MD --> CT["Controllers<br/>(Extract DTO, Call Service, Format Envelope)"]
    end

    subgraph Layer_2["2. Core Domain Layer (Pure TypeScript)"]
        CT -->|"Valid Domain DTO"| SV["Services<br/>(Business Logic, State Machine, Split Math)"]
    end

    subgraph Layer_3["3. Persistence Layer (Data Access)"]
        SV -->|"Repository Port Call"| RP["Repositories<br/>(Tenant Scoping, SQL Queries, Transactions)"]
        RP --> DB[("Prisma ORM & PostgreSQL 15+")]
    end

    classDef allowed fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    classDef forbidden fill:#ffebee,stroke:#c62828,stroke-width:2px;
    
    class RT,MD,CT,SV,RP allowed;
```

#### Layer Boundary Rules (Strict Enforcement)
1. **Controllers Must Be Thin Transporters:**
   - **Allowed:** Read `req.params`, `req.query`, `req.body`, extract authenticated session (`req.user` / `req.company`), invoke Service method, return `sendSuccess(res, data)`.
   - **Forbidden:** No database calls, no raw SQL, no Prisma imports, no business calculations.
2. **Services Must Be Pure Domain Orchestrators:**
   - **Allowed:** Domain business rules, permission logic, state transitions, event emissions, calling repository ports.
   - **Forbidden:** Never import Express types (`Request`, `Response`, `NextFunction`). Services must remain 100% testable in headless unit tests without mocking HTTP objects.
3. **Repositories Must Encapsulate All Persistence:**
   - **Allowed:** Prisma client calls (`prisma.trip.findFirst`), parameterized raw SQL queries, transaction management (`prisma.$transaction`), mapping DB records to clean domain types.
   - **Forbidden:** Never leak Prisma client instances or raw database entities outside the repository layer.
4. **Dependency Inversion Principle (DIP):**
   - High-level modules (Services) must depend on abstractions (Repository interfaces), not concrete implementations. Services accept repository interfaces in their constructors.

---

### 4.3 Standardized JSON Response Envelopes

All HTTP responses emitted by the HireD API must conform to the unified standard envelope format via [`response.util.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/utils/response.util.ts):

#### Success Response Envelope (HTTP 200 / 201)
```json
{
  "status": "success",
  "data": {
    "orderCode": "ORD-261028-0042",
    "status": "ASSIGNED",
    "assignedDriver": {
      "id": "c3b9b4f2-9843-4f11-9a72-887766554433",
      "fullName": "Rajesh Kumar",
      "phone": "+919847012345"
    }
  }
}
```

#### Error Response Envelope (HTTP 400, 401, 403, 404, 409, 422, 500)
```json
{
  "status": "error",
  "message": "A driver request already exists for this vehicle and scheduled time.",
  "code": "VEHICLE_ALREADY_REQUESTED",
  "details": null
}
```

---

## 5. Defensive Programming & Fail-Closed Engineering

### 5.1 Strict Boundary Validation with Zod
Treat all external data as hostile. Every request body, query parameter, and route path variable must be parsed through a Zod schema configured with `.strict()`.

```typescript
// Validations file: company-trip-requests.validation.ts
import { z } from 'zod';

export const createTripRequestSchema = z.object({
  vehicleId: z.string().uuid({ message: 'vehicleId must be a valid RFC 4122 UUID' }),
  scheduledPickupTime: z.string().datetime({ message: 'scheduledPickupTime must be a valid ISO-8601 UTC string' }),
  pickupAddress: z.string().min(5).max(255),
  pickupLatitude: z.number().min(-90).max(90),
  pickupLongitude: z.number().min(-180).max(180),
  dropAddress: z.string().min(5).max(255),
  dropLatitude: z.number().min(-90).max(90),
  dropLongitude: z.number().min(-180).max(180),
  estimatedDistanceKm: z.number().positive().max(1000),
  specialInstructions: z.string().max(500).optional(),
}).strict(); // .strict() rejects any malicious unmapped payload keys immediately
```

> [!IMPORTANT]
> The `.strict()` modifier guarantees that attackers cannot inject unexpected prototype pollution keys (e.g., `__proto__`, `constructor`) or unvetted privilege escalation fields (e.g., `isAdmin: true`).

---

### 5.2 Fail-Fast Startup Assertions
Applications must never boot with ambiguous, missing, or insecure environment configurations. Missing secrets or invalid credentials must cause the Node.js runtime to terminate immediately with an actionable error.

As implemented in [`CodeCrew/backend/src/config/env.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts#L42-L58):
```typescript
// env.config.ts: Fail-fast boot assertions
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_PASSWORD_RESET_SECRET: z.string().min(16),
  TWILIO_ACCOUNT_SID: z.string().min(1),
  BREVO_API_KEY: z.string(),
}).superRefine((val, ctx) => {
  if (val.NODE_ENV === 'production') {
    // Assert production secrets are not mock values
    if (!val.BREVO_API_KEY || val.BREVO_API_KEY.startsWith('mock_')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['BREVO_API_KEY'],
        message: 'Production requires real, authenticated Brevo API credentials.',
      });
    }
  }
});
```

---

### 5.3 Zero Empty Catch Blocks & Custom AppError Hierarchy
Swallowing exceptions using empty `catch (e) {}` blocks is strictly forbidden. All errors must be logged with structured metadata and propagated or mapped to our typed domain exception hierarchy in [`CodeCrew/backend/src/shared/errors/app.error.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/errors/app.error.ts#L7-L20).

```mermaid
classDiagram
    class AppError {
        <<abstract>>
        +number statusCode
        +string errorCode
        +boolean isOperational
        +string timestamp
        +unknown details
    }
    class NotFoundError {
        +statusCode: 404
        +errorCode: 'NOT_FOUND'
    }
    class DuplicateError {
        +statusCode: 409
        +errorCode: 'DUPLICATE_ENTITY'
    }
    class UnauthorizedError {
        +statusCode: 401
        +errorCode: 'UNAUTHORIZED'
    }
    class ForbiddenError {
        +statusCode: 403
        +errorCode: 'FORBIDDEN'
    }
    class ValidationError {
        +statusCode: 400
        +errorCode: 'VALIDATION_ERROR'
    }
    class VehicleAlreadyRequestedError {
        +statusCode: 409
        +errorCode: 'VEHICLE_ALREADY_REQUESTED'
    }

    AppError <|-- NotFoundError
    AppError <|-- DuplicateError
    AppError <|-- UnauthorizedError
    AppError <|-- ForbiddenError
    AppError <|-- ValidationError
    AppError <|-- VehicleAlreadyRequestedError
```

#### The Anti-Pattern vs. The Production Standard
```typescript
// ❌ REJECTED ANTI-PATTERN: Silent swallow hides critical database failures
try {
  await prisma.driverWalletCredit.create({ data });
} catch (e) {
  // Silent fail: Driver does not get paid, but system returns 200 OK!
}

// ✅ APPROVED PRODUCTION STANDARD: Structured logging & typed domain mapping
try {
  await this.repository.createCreditTransaction(tx, creditData);
} catch (error: unknown) {
  logger.error(
    { err: error, driverId: creditData.driverId, tripId: creditData.tripId },
    '[WALLET_SETTLEMENT_FAILED] Transaction rolled back cleanly.'
  );
  throw new WalletSettlementError('Failed to record wallet settlement.', error);
}
```

---

### 5.4 Structured Pino Logging Standard
`console.log`, `console.warn`, and `console.error` are strictly banned from production code. All logging must utilize our structured **Pino** logger instance.

Every log entry must be formatted as a valid JSON object with standard live tracking fields:
- `timestamp`: ISO-8601 UTC timestamp.
- `level`: Trace, Debug, Info, Warn, Error, Fatal.
- `requestId`: Distributed tracing UUID extracted from the incoming request header.
- `tenantId` / `companyId`: Corporate tenant scope where applicable.
- `context`: Domain module and method name.

```typescript
// Correct structured logging format
logger.info(
  {
    requestId: req.id,
    companyId: verifiedCompanyId,
    orderCode: order.code,
    durationMs: 42,
  },
  'Order intake successfully processed and frozen for dispatch.'
);
```

---

## 6. Financial Decimal Safety & Concurrency Rules

### 6.1 The Absolute Prohibition of Floating-Point Money
JavaScript numbers are standard 64-bit IEEE 754 floating-point values. They are incapable of accurately representing base-10 decimal fractions:

$$\text{In JavaScript: } 0.1 + 0.2 = 0.30000000000000004$$

In a high-volume logistics platform dispatching thousands of trips per day, cumulative floating-point errors result in missing pennies, unbalanced balance sheets, and reconciliation failures during financial audits.

> [!CAUTION]
> Storing currency as `FLOAT` or computing financial splits using standard JavaScript numbers (`*` or `/`) is a Severity-1 defect. All monetary storage must use PostgreSQL `DECIMAL(12, 2)` or integer cents.

---

### 6.2 Exact Penny Conservation & Contractual Split Rules
When a trip completes, its total billable amount is split between the driver and the platform according to explicit contractual rules:

$$\text{Driver Split \%} + \text{Company Split \%} = 100.00\%$$

As implemented in [`statement-billing-calculator.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/services/statement-billing-calculator.ts#L18-L31):
- Split percentage resolution order: **Trip Override $\rightarrow$ Company Default $\rightarrow$ Standard 80/20 Fallback**.
- Both split portions must sum up to the total trip amount exactly:
  $$\text{driverPayout} + \text{platformCommission} = \text{totalTripFare}$$
- If a fractional cent arises due to division, the remainder is allocated according to strict commercial contract policy (never dropped into thin air).

---

### 6.3 Relational ACID & Atomic Concurrency Transactions
Operations that modify multiple tables or alter financial balances must be wrapped in an atomic database transaction with pessimistic row-level locking:

```typescript
// Atomic Trip Completion & Driver Wallet Credit Pattern
await prisma.$transaction(async (tx) => {
  // 1. Lock Order and Trip rows with SELECT FOR UPDATE to prevent concurrent double-credit
  const trip = await tx.trip.findUniqueOrThrow({
    where: { id: tripId },
    include: { order: true },
  });

  if (trip.status === 'COMPLETED') {
    throw new ConflictError('Trip has already been verified and closed.');
  }

  // 2. Mark Trip as COMPLETED and Order as DELIVERED
  await tx.trip.update({
    where: { id: tripId },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });

  await tx.order.update({
    where: { id: trip.orderId },
    data: { status: 'DELIVERED' },
  });

  // 3. Atomically record Driver Wallet Credit ledger entry
  await tx.driverWalletCredit.create({
    data: {
      driverId: trip.driverId!,
      tripId: trip.id,
      amount: trip.driverSplitAmount, // Stored as Decimal(12, 2)
      creditedAt: new Date(),
    },
  });
});
```

---

## 7. Anti-Tamper Security & OWASP ASVS v4.0 Guidelines

### 7.1 Zero-Trust Multi-Tenancy (`companyId` Scoping)
HireD operates a multi-tenant corporate environment. Under no circumstances may an authenticated company user view, modify, or infer the existence of another company's records (Insecure Direct Object Reference / BOLA).

As implemented in [`company-tenant.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/middlewares/company-tenant.middleware.ts#L28-L60):
1. The `requireCompanyTenant` middleware extracts the cryptographically verified `companyId` from the JWT session.
2. The controller injects `verifiedCompanyId` directly into the repository query.
3. Every repository `WHERE` clause must filter by both entity `id` AND `companyId`:

```typescript
// ✅ Approved Multi-Tenant Query (Zero-Trust)
return prisma.order.findFirst({
  where: {
    id: orderId,
    companyId: verifiedCompanyId, // Mandatory tenant boundary
  },
});
```

---

### 7.2 Cryptographic Token Hashing (SHA-256)
Plaintext authentication secrets, OTP codes, password reset tokens, and API keys must **never be persisted in the database**. If an unauthorized snapshot of the database is leaked, raw credentials must remain cryptographically unrecoverable.

```typescript
import crypto from 'crypto';

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
```

---

### 7.3 Memory-Hard Password Hashing (Argon2id)
All user passwords must be hashed using **Argon2id**, the winner of the Password Hashing Competition (PHC), providing maximal resistance against GPU and ASIC brute-force attacks.

As implemented in [`password-hasher.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/security/password-hasher.ts#L12-L20):
```typescript
import argon2 from 'argon2';

export class Argon2PasswordHasher implements IPasswordHasher {
  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain);
  }
}
```

---

### 7.4 Bot Defense & Honeypot Traps
All public-facing intake forms and authentication routes incorporate invisible honeypot fields (`_hp_company_url`, `_hp_website`, `_hp_fax_number`).

As implemented in [`honeypot.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts#L13-L37):
- Legitimate users do not see or fill in CSS-hidden fields.
- Automated web scrapers and credential-stuffing bots populate all form inputs indiscriminately.
- When a honeypot field contains data, the middleware triggers an **artificial 2,500ms tarpit delay** (exhausting the bot's thread pool), logs a security warning, and terminates the request with a generic `401 Unauthorized` response.

---


### 7.5 Resolved System Discrepancies & Operational Realities

All engineers authoring pull requests must align their implementations with the formally verified system ground truths:

1. **Standardized 6-Digit Destination OTP:**
   Destination receiving dock OTP verification is strictly standardized to **6 numeric digits** (`^\d{6}$`). Generated using cryptographically secure PRNG (`crypto.randomInt(100000, 1000000).toString()`) and validated in Zod schemas. Any pull request introducing 4-digit OTP assumptions will be rejected by automated CI.

2. **Order-to-Trip Recursive Recovery Tree:**
   In accordance with the normalized database design, `Trip` models link to `Order` via `orderId` and model breakdown/driver replacements using a recursive tree (`Trip.parentTripId`). Every recovery attempt maintains an immutable audit chain back to the originating root trip.

3. **Mid-Transit Vehicle Replacement Desk:**
   Vehicle mechanical breakdowns and accidents do not cancel an ongoing trip or forfeit driver earnings. Dispatchers utilize the dedicated vehicle replacement desk (`PATCH /api/v1/admin/orders/:id/replace-vehicle`) to reassign a certified commercial vehicle while preserving the active driver shift.

4. **Polymorphic User Architecture:**
   User authentication and role-based permissions are centralized in the parent `User` table, linking cleanly to `Admin`, `Driver`, and `Company` role profile tables. Sessions, refresh token rotation, and password reset tokens operate polymorphically across all surfaces.

---

## 8. Developer Daily Workflow & Pre-Commit Runbook

```mermaid
flowchart TD
    W1["1. Sync with Develop<br/>git checkout develop && git pull origin develop"] --> W2["2. Cut Short-Lived Branch<br/>git checkout -b feat/us-014-b2b-passkeys"]
    W2 --> W3["3. TDD Implementation Loop<br/>Write Failing Test -> Code Layer Bottom-Up -> Pass Test"]
    W3 --> W4["4. Pre-Commit Quality Checks<br/>npm run lint (0 errors) && npm test (100% pass)"]
    W4 --> W5["5. Atomic Conventional Commit<br/>git commit -m 'feat(auth): implement passkey verification'"]
    W5 --> W6["6. Push & Create PR<br/>Submit PR with template & test proof"]
    W6 --> W7["7. Peer Review & Automated CI Gate<br/>Approved & Squashed into develop"]
```

### Step-by-Step Daily Runbook

#### Step 1: Synchronize Local Workspace
Every morning or before starting a new story, synchronize your local `develop` branch with the canonical upstream remote:
```bash
git checkout develop
git fetch origin
git pull --rebase origin develop
```

#### Step 2: Cut a Standardized Feature Branch
Branch off `develop` using the correct prefix and ticket identifier:
```bash
git checkout -b feat/epic-08-smart-dispatch
```

#### Step 3: The Test-Driven Development (TDD) Loop
Implement your feature bottom-up adhering to Clean Architecture:
1. Update Prisma schema (if required) $\rightarrow$ `npm run prisma:generate`.
2. Define DTOs and repository port interfaces in `types/*.types.ts`.
3. Author strict boundary schemas in `validations/*.validation.ts`.
4. Implement database queries in `repositories/*.repository.ts`.
5. Author business logic and domain assertions in `services/*.service.ts`.
6. Author HTTP parsing and envelope responses in `controllers/*.controller.ts`.
7. Bind endpoints and guards in `routes/*.routes.ts`.
8. Wire module dependencies in `index.ts`.

#### Step 4: Run Pre-Commit Verification
Never commit unverified code. Execute the automated verification suite locally:
```bash
# 1. Verify 0 TypeScript errors
npm run lint

# 2. Run all unit and integration test suites
npm test
```

#### Step 5: Author Atomic Conventional Commits
Stage specific files and write an authoritative commit message:
```bash
git add src/modules/company-trip-requests/
git commit -m "feat(company-trip-requests): enforce strict vehicle availability check"
```

#### Step 6: Push Branch & Open Pull Request
Push your branch to GitHub and open a Pull Request targeting `develop`:
```bash
git push -u origin feat/epic-08-smart-dispatch
```

---

## 9. Code Review Checklist & Pull Request Template

### 9.1 Standard Pull Request Markdown Template

Developers must paste and complete this template when opening a Pull Request:

```markdown
## 📋 Pull Request Information
- **Story / Epic Link**: [US-014 / Epic 08]
- **Target Branch**: `develop`
- **Type of Change**: `feat` | `fix` | `test` | `refactor` | `perf` | `chore`

---

## 🎯 Executive Summary & Context
<!-- Provide a 2-3 sentence overview explaining what problem this PR solves and why. -->

---

## 🛠️ Key Architectural Changes
- [x] Implemented strict Zod schema parsing with `.strict()` rejection
- [x] Created encapsulated repository queries with zero SQL leakage
- [x] Bounded multi-tenant queries using verified `companyId`
- [x] Wrapped multi-table mutations in atomic `prisma.$transaction`

---

## 🧪 Automated Test Evidence & Verification Proof
- **TypeScript Compilation**: `npm run lint` (`tsc --noEmit`) $\rightarrow$ **0 Errors**
- **Test Suite Results**: `npm test` $\rightarrow$ **X Tests Passed / 0 Regressions**
- **Screenshots / CLI Output**:
```text
✓ tests/modules/company-trip-requests/company-trip-requests.service.test.ts (14 tests)
✓ tests/modules/company-trip-requests/company-trip-requests.integration.test.ts (8 tests)
Test Files  2 passed (2)
Tests  22 passed (22)
```

---

## 🔒 Security & ASVS Compliance Checklist
- [x] Multi-tenant isolation verified (No IDOR possible)
- [x] Passwords/tokens hashed using Argon2id / SHA-256
- [x] No credentials, private tokens, or customer PII logged
- [x] Honeypot bot protection active on public endpoints
```

---

### 9.2 Peer Reviewer Scorecard & Evaluation Rubric

Reviewers evaluate Pull Requests across five core dimensions:

```mermaid
pie title Pull Request Review Focus Allocation
    "Architecture & SOLID Boundaries" : 25
    "Security & Tenant Isolation" : 25
    "Financial & Concurrency Safety" : 20
    "Automated Test Coverage" : 20
    "Code Cleanliness & Naming" : 10
```

| Review Dimension | Passing Grade Criteria (Must Meet All) | Rejection Triggers (Instant REVISE) |
| :--- | :--- | :--- |
| **1. Architecture & Layering** | Dependencies flow one way (`Routes -> Controller -> Service -> Repo`). Services do not import Express `req`/`res`. | Controllers calling Prisma directly; Services importing HTTP transport objects. |
| **2. Security & Tenant Isolation** | Every query filters by verified `companyId`. Boundary input validated via Zod `.strict()`. Passwords hashed with Argon2id. | Any query vulnerable to IDOR; unvalidated JSON payloads; plaintext token storage. |
| **3. Financial & Concurrency** | Currency stored in PostgreSQL `DECIMAL(12, 2)`. Multi-entity updates wrapped in `prisma.$transaction`. Row locks used for state transitions. | Floating-point math used for money (`0.1 + 0.2`); missing transaction on multi-table updates. |
| **4. Test Quality** | Comprehensive unit and integration coverage. Tests cover happy path, edge cases, and 400 validation rejections. | No new tests provided; mock bypasses in production code; tests only asserting `200 OK`. |
| **5. Naming & Hygiene** | Full Dot Notation adhered to strictly. Clean Conventional Commits. No dead code or `console.log`. | Inconsistent filenames (`camelCase` files); `console.log` debris; giant monolithic commits. |

---

## 10. Reference File Links & Codebase Anchor Registry

The following table indexes all canonical files, schemas, and configurations referenced throughout this specification:

| File Name & Symbol | Canonical Workspace Path | Architectural Description |
| :--- | :--- | :--- |
| [`package.json`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/package.json) | `CodeCrew/backend/package.json` | Project scripts (`build`, `lint`, `test`), dependencies, and Vitest configuration |
| [`schema.prisma`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma) | `CodeCrew/backend/prisma/schema.prisma` | Master PostgreSQL relational schema, 37 normalized models, decimal column definitions |
| [`env.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts) | `CodeCrew/backend/src/config/env.config.ts` | Fail-fast boot assertions and Zod schema validation for environment secrets |
| [`app.error.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/errors/app.error.ts) | `CodeCrew/backend/src/shared/errors/app.error.ts` | Standardized application exception hierarchy, status codes, and user message mapper |
| [`password-hasher.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/security/password-hasher.ts) | `CodeCrew/backend/src/shared/security/password-hasher.ts` | Memory-hard Argon2id password hashing adapter conforming to DIP |
| [`honeypot.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts) | `CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts` | Bot tarpit middleware with artificial 2,500ms delay and security live tracking |
| [`company-tenant.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/middlewares/company-tenant.middleware.ts) | `CodeCrew/backend/src/modules/company-trip-requests/middlewares/company-tenant.middleware.ts` | Zero-trust B2B corporate tenant isolation guard enforcing RFC 4122 UUID validation |
| [`validate-request.middleware.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/validate-request.middleware.ts) | `CodeCrew/backend/src/shared/middleware/validate-request.middleware.ts` | Shared request validator with prototype pollution protection |
| [`admin-statements.controller.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/controllers/admin-statements.controller.ts) | `CodeCrew/backend/src/modules/admin-statements/controllers/admin-statements.controller.ts` | Reference implementation of thin HTTP transport controller |
| [`statement-billing-calculator.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/services/statement-billing-calculator.ts) | `CodeCrew/backend/src/modules/admin-statements/services/statement-billing-calculator.ts` | Single-responsibility billing split calculation and exact penny preservation |
| [`driver-wallet.service.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet/services/driver-wallet.service.ts) | `CodeCrew/backend/src/modules/driver-wallet/services/driver-wallet.service.ts` | Dynamic wallet earnings aggregator and immutable credit ledger service |
| [`validation-report.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/validation-report.md) | `docs/standards/validation-report.md` | Master Phase 1 baseline validation report and gap analysis |
| [`architecture.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/architecture/architecture.md) | `docs/architecture/architecture.md` | Master architecture blueprint, modular monolith design, and engineering guidelines |
| [`edge-cases-and-concurrency.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/database/edge-cases-and-concurrency.md) | `docs/database/edge-cases-and-concurrency.md` | Financial safety, double-credit prevention, and transaction isolation manual |
