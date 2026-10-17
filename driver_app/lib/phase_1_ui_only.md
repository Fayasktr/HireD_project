# Phase 1: UI Only

Reusable for any feature. Read the feature description file first. Replace `<feature>` with the feature name.

## Instruction for the AI agent

You are in Phase 1 of `<feature>`. Build the screens and widgets only. Use dummy data. Write no backend logic, no real API calls, and no business rules. Stop when the exit criteria are met.

## Purpose

Produce a complete, walkable user interface for the feature so that the whole flow can be seen and judged before any logic exists.

## Inputs

- The feature description file
- The design references (screens, theme, colors)
- The project's existing shared widgets and theme

## Rules

1. **Real elements only.** Use real Flutter widgets for every control: buttons, text fields, switches, checkboxes, navigation. Never use a `Container` with `Text` to imitate a button or input.
2. **No backend, no business logic.** No API calls, no repositories with real behavior, no validation rules beyond what the UI needs to look correct, no state machines. Local UI state is allowed only to simulate the flow (for example, changing a status label after a tap).
3. **Dummy data lives in one place.** Put all hard-coded data in a single clearly named file (for example `<feature>_dummy_data.dart`). Mark every use with the comment `// PHASE1-DUMMY` so it can be found and removed later.
4. **Navigation works.** Every screen in the flow is reachable, and every button that should navigate does.
5. **Device integrations may be real when they need no backend.** Examples: opening a map link, reusing an existing camera module, showing a map preview with fixed coordinates.
6. **Use the theme.** Colors, text styles, spacing and radii come from the theme or shared tokens. No hard-coded colors or font sizes in widgets.
7. **Build the visual states in the design.** Loading, empty, error, disabled and success states exist as widgets, so Phase 3 only has to wire them.
8. **Layer placement.** Screens and widgets go in the `presentation` layer. Dummy data stays isolated. Do not create `domain` or `data` code in this phase, except plain models if the UI needs them.
9. **Reuse before creating.** Check shared widgets first. Extract a widget when it is used more than once.
10. **Do not overbuild.** Build only what the feature description lists.

## Steps

1. List the screens and states from the feature description.
2. Build shared and reusable widgets first.
3. Build each screen with dummy data.
4. Wire navigation between screens.
5. Walk the whole flow by hand.

## Deliverables

- All screens and widgets for the feature
- One dummy data file, every usage marked `// PHASE1-DUMMY`
- Working navigation

## Exit criteria

- The app runs and the complete flow can be walked from start to finish by hand.
- No layout overflow errors on a small screen (360 x 640) or a large one.
- `flutter analyze` shows no errors.
- Every interactive element is a real widget and is at least 48 x 48 dp.
- Nothing calls a backend.

## Hand-off to Phase 2

State which screens, widgets and states exist, and where the dummy data file is.
