# Phase 4: Cleanup and Review

Reusable for any feature. Read the feature description file first. Replace `<feature>` with the feature name.

## Instruction for the AI agent

You are in Phase 4 of `<feature>`. Review everything written, remove unused or redundant code, and tidy the result. This phase must not change behavior. Stop when the acceptance criteria are met.

## Purpose

Leave the feature clean, consistent and correct, with nothing left over from earlier phases.

## Inputs

- The feature description file
- The finished implementation and the full test suite

## Rules

1. **No behavior changes.** This is cleanup. If you find a bug, write a failing test first, then fix it, and note it in the report.
2. **Tests stay green.** Run the full suite after each group of changes.
3. **Delete, do not comment out.** Remove dead code instead of commenting it out.

## Checklist

### Leftovers
- Search for `PHASE1-DUMMY`, `TODO`, `FIXME`, `print(`, `debugPrint(`, and commented-out code. Remove or resolve each.
- Delete the dummy data file if it still exists.
- Remove temporary stubs, unused mocks and unused test helpers.

### Unused and redundant code
- Remove unused imports, variables, functions, classes, widgets, routes and assets.
- Remove packages from `pubspec.yaml` that nothing uses.
- Merge duplicate widgets or functions into one reusable piece.
- Split very large files or methods into smaller ones with a single responsibility.

### Quality
- Names are clear and consistent with the project's conventions.
- Comments exist only where the code cannot explain itself.
- Layers are respected: no data source calls from the UI, no Flutter imports in `domain`.
- No hard-coded colors, strings that belong in the theme or configuration, secrets, or URLs.
- Error, loading and empty states are all handled.

### Tooling
- Run `dart fix --apply`.
- Run `dart format .`.
- Run `flutter analyze` and fix every warning.
- Run the full test suite.

### Against the spec
- Compare the result with the feature description, responsibility by responsibility.
- Confirm every business rule has a passing test.
- Confirm nothing was built that the feature description does not list.

### Documentation and history
- Update the feature README or notes if behavior or setup changed.
- Commit in small, logical commits that follow the team's commit convention.

## Deliverables

- A clean codebase for the feature
- A short report: what was removed, what was merged, bugs found (with their tests), and anything left open

## Acceptance criteria

- All tests pass.
- `flutter analyze` reports no issues.
- The code is formatted.
- No dummy data, debug output, unused code, or unused packages remain.
- Every item in the feature description is implemented and every rule is covered by a test.
