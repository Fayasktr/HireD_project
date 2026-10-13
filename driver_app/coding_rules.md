# AI Coding Rules — HireD Driver App (`driver_app`)

These instructions are mandatory for any AI coding agent working on the `driver_app` codebase. Adhere strictly to these principles to maintain code quality, ensure architectural integrity, and optimize token usage.

---

## 1. Strict Workspace Boundary & Scope

- **Isolated Scope:** All reading, writing, searching, and execution must strictly stay inside `driver_app/`.
- **Zero Out-of-Scope Access:** NEVER open, inspect, search, or edit any directory outside `driver_app/` (e.g., `back-end/`, `admin-panel/`, `b2b-portal/`, `docs/`, or root configuration files) **unless the user explicitly requests it in the prompt**.
- If external contract details (e.g., backend API specifications) are missing, **ask the user** instead of reading outside files.

---

## 2. Planning, Clarification & Task Analysis

- **Analyze Before Coding:** Carefully analyze requirements, review existing files, and break the request into structured subtasks before executing changes.
- **Never Assume Ambiguities:** If requirements, models, or workflows are ambiguous, ask the user immediately using direct, concise questions. Do not make guesswork assumptions.
- **`implementation.md` for Large / Complex Tasks:**
  - Whenever a task touches multiple layers, alters architectural flow, or refactors major components, create an `implementation.md` inside that specific feature folder (e.g., `lib/features/<feature_name>/implementation.md`) before writing production code.
  - Detail:
    1. Feature scope & architecture layers (Data, Domain, Presentation).
    2. Step-by-step checklist.
    3. State management strategy & Riverpod providers.
    4. Validation plan.
- **Divide and Conquer:** For large modules, execute step-by-step incrementally rather than dumping massive multi-file updates all at once.

---

## 3. Token Efficiency & Context Management

- **Targeted Tool Calls:** Do not indiscriminately search or read large directories. Fetch only the files directly involved in the task.
- **Concise Outputs:** Avoid verbose explanations or repeating entire unmodified files. Provide focused diffs and concise summaries.
- **Appropriate Model & Agent Selection:** Select the right model depth for the complexity of the task; do not waste high-tier reasoning on basic boilerplate or simple renames.
- **Keep Prompts Focused:** Attach only relevant rule files (e.g., attach `ui_coding_rules.md` only when doing UI work).

---

## 4. Architecture & Coding Standards

- **Clean Architecture Adherence:**
  - `lib/core/`: Global cross-cutting services, utilities, network clients, constants.
  - `lib/config/`: Routes, theme definitions, environment configs.
  - `lib/shared/`: Reusable domain-agnostic widgets, generic models, helpers.
  - `lib/features/<feature>/`:
    - `data/` (data sources, DTOs, repository implementations, mappers).
    - `domain/` (entities, repository contracts, use cases — pure Dart, no Flutter UI imports).
    - `presentation/` (screens, widgets, controllers/providers, states).
    - `di/` (feature dependency injection / provider declarations).
- **Naming Conventions:**
  - Files: `snake_case.dart` (e.g., `driver_profile_screen.dart`, `trip_repository.dart`).
  - Classes / Enums: `PascalCase` (e.g., `TripRepository`, `DriverModel`).
  - Variables / Methods / Providers: `camelCase` (e.g., `tripListProvider`, `fetchAssignedTrips()`).
  - DTOs & Entities: Suffix DTOs with `Dto` (`TripDto`) and keep pure business models as clean nouns (`Trip`).

---

## 5. Verification & Definition of Done

A task is **NEVER** complete until all the following steps pass:

1. **Static Analysis & Lint Check:**
   - Run `flutter analyze` inside `driver_app/`.
   - Ensure **zero** errors and resolve any newly introduced warnings or lints.
2. **Compilation / Syntax Check:**
   - Verify there are no missing imports, broken types, or unresolved symbols.
3. **Tests (when applicable):**
   - Run `flutter test` if tests cover the modified code, ensuring regressions do not occur.
4. **Architectural Sanity:**
   - Confirm domain logic does not depend on Flutter UI elements or external frameworks.
