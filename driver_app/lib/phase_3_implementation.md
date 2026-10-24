# Phase 3: Implementation

Reusable for any feature. Read the feature description file first. Replace `<feature>` with the feature name.

## Instruction for the AI agent

You are in Phase 3 of `<feature>`. Write the logic that makes the Phase 2 tests pass. Replace all Phase 1 dummy data. Do not weaken or edit the tests to make them pass. Stop when the exit criteria are met.

## Purpose

Build the real behavior (the "green" step) by implementing the feature on top of the Phase 1 UI, guided by the Phase 2 tests.

## Inputs

- The feature description file
- The Phase 1 UI and dummy data file
- The Phase 2 tests and stubs

## Rules

1. **Red, green, refactor.** Take one failing test, write the smallest code that passes it, then tidy. Repeat.
2. **Do not change tests to pass them.** If a test is wrong, stop and report it with the reason. Fix the test only with that justification written down.
3. **Follow Clean Architecture.**
   - `domain`: entities, repository interfaces, use cases. No Flutter or network imports.
   - `data`: models, data sources, repository implementations, mappers, real-time clients.
   - `presentation`: screens and state. UI never calls data sources directly.
4. **Replace dummy data.** Every `// PHASE1-DUMMY` usage is replaced by real data flowing through the layers. The dummy data file is deleted when nothing uses it.
5. **Handle errors properly.** Convert exceptions to typed failures in the data layer. The UI shows messages for failures and never shows raw exceptions.
6. **Wire every state.** Loading, empty, error, success, and disabled states from Phase 1 are driven by real state.
7. **Protect actions.** Guard against double submits. Keep state unchanged when an action fails.
8. **Optional data never blocks.** If the feature description says something is audit-only or optional, its failure must not stop the user's action.
9. **No hard-coded configuration.** Base URLs, keys and secrets come from the project's environment configuration.
10. **Reuse existing project code** (network client, auth handling, theme, shared widgets). Do not duplicate it.
11. **Ask before adding a package.**
12. **Do not add behavior that has no test.** If the behavior is needed, report the missing test first.

## Recommended order

1. Domain: entities, interfaces, use cases
2. Data: models, mappers, data sources, repository implementations
3. State and presentation wiring
4. Real-time clients and events
5. Remove dummy data
6. Run the manual test checklist

## Deliverables

- Implemented layers with all Phase 2 tests passing
- Dummy data removed
- Notes on any test that was found wrong and why it changed

## Exit criteria

- The full test suite passes.
- `flutter analyze` shows no errors.
- No `// PHASE1-DUMMY` markers remain in production code paths.
- The main flow works against the real backend or a mock server.
- The manual test checklist from Phase 2 has been run, with the results noted.

## Hand-off to Phase 4

State what was implemented, any deviations from the feature description, and any known gaps.
