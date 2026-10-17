# Phase 2: Test First

Reusable for any feature. Read the feature description file first. Replace `<feature>` with the feature name.

## Instruction for the AI agent

You are in Phase 2 of `<feature>`. Write tests for the critical logic before the logic exists. Create only the minimal stubs needed for the tests to compile. Do not implement any real logic. Stop when the exit criteria are met.

## Purpose

Define the expected behavior as executable tests (test-driven development, "red" step). The tests become the acceptance criteria for Phase 3.

## Inputs

- The feature description file, especially the business rules and edge cases
- The Phase 1 UI

## What to test

Write tests for the critical logic only:
- Business rules and state transitions
- Validation (inputs, limits, formats)
- Use cases and repository behavior (with mocked data sources)
- Key widget behavior: correct state shown, buttons enabled or disabled correctly, error messages, the main flows

## What not to test

Put these in a manual test checklist instead:
- Device integrations: opening maps or the dialer, camera hardware, OS permission dialogs
- Pure layout and visual appearance
- Trivial getters, plain data classes, and framework behavior

## Rules

1. **Tests first.** Write the tests before any implementation exists.
2. **Stubs only.** Create minimal interfaces and classes so the tests compile. Stub methods throw `UnimplementedError`. No real logic.
3. **Red for the right reason.** Run the tests. They must fail because the behavior is missing, not because of a compile error or a broken test.
4. **One behavior per test.** Name tests `should <expected behavior> when <condition>`. Use the Arrange, Act, Assert structure.
5. **Deterministic.** No real network, real time, or randomness. Inject fakes or mocks for data sources, services, and the clock. Use the project's existing mocking library.
6. **Mirror the source layout.** `test/` follows the structure of `lib/`.
7. **Cover edge cases.** For every rule, think through the categories below.
8. **Trace to the rules.** Every business rule in the feature description has at least one test.

## Edge case checklist

- Empty, null, missing, or malformed input
- Boundary values (minimum, maximum, just inside, just outside)
- Invalid formats and wrong types
- Invalid state transitions (acting on a trip or item in the wrong status)
- Duplicate actions (double tap, repeated submit)
- Network failure, timeout, server error, and unauthorized response
- Permission denied or unavailable device capability
- Partial failure (one step of a multi-step action fails)
- Real-time events arriving at awkward times (while on the screen, after leaving it)
- Retry after failure
- Time zone and formatting differences

## Steps

1. Read the business rules and map each to tests.
2. Create stubs so tests compile.
3. Write unit tests (domain, data, state).
4. Write widget tests for key flows.
5. Run everything and confirm the tests fail for the right reasons.
6. Write the manual test checklist.

## Deliverables

- Test files and the minimal stubs
- A traceability table: rule, test names
- A manual test checklist for excluded items
- The test run output showing the expected failures

## Exit criteria

- Every critical behavior and edge case has a test.
- The suite compiles and runs.
- Every test fails for the right reason.
- The traceability table has no uncovered rule.

## Hand-off to Phase 3

State how many tests exist, the test file locations, and the manual checklist.
