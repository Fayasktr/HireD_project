# Flutter UI Coding Rules — HireD Driver App (`driver_app`)

Attach this rule file to any task involving Flutter UI design, layout implementation, widget authoring, or screen development.

---

## 1. Component Reusability & Decomposition

- **Granular, Small Widgets:** Break long `build()` methods down into small, dedicated widget classes. Never build a monolithic screen widget containing hundreds of nested lines.
- **Prefer Dedicated Widget Classes over Helper Methods:**
  - Create separate `StatelessWidget` / `ConsumerWidget` classes rather than writing `Widget _buildItem()` functions inside the parent screen, ensuring optimal Flutter rebuild cycles.
- **Shared vs Feature-Specific Widgets:**
  - Put generic, app-wide UI elements (e.g., custom buttons, loading spinners, app text fields, standard dialogs) inside `lib/shared/widgets/` or `lib/core/widgets/`.
  - Put domain-specific subcomponents (e.g., `TripCard`, `OtpInputSheet`, `DocumentUploadTile`) inside `lib/features/<feature>/presentation/widgets/`.

---

## 2. Centralized Design Tokens (No Hardcoded Values)

- **Colors:**
  - Never hardcode raw hex values (e.g., `Color(0xFF1E88E5)`) directly into presentation widgets.
  - Access colors via `Theme.of(context).colorScheme` or centralized constants in `lib/config/themes/` / `lib/core/constants/`.
- **Typography & Text Styles:**
  - Use `Theme.of(context).textTheme` (e.g., `titleMedium`, `bodyLarge`, `labelSmall`).
  - Do not duplicate font families, sizes, or line heights inline across multiple screens.
- **Spacing & Dimensions:**
  - Use consistent spacing scales (e.g., 4, 8, 12, 16, 24, 32) defined centrally in `lib/core/constants/app_dimensions.dart` or standard shared padding helpers.

---

## 3. Responsive & Safe Layouts

- **Keyboard & Overflow Protection:** Wrap scrollable forms and dynamic views in `SingleChildScrollView` or `ListView` with appropriate padding to prevent `RenderFlex overflow` errors when the virtual keyboard pops up.
- **Safe Area Insets:** Always account for system status bars, notches, and home indicator gestures using `SafeArea` where needed.
- **Const Constructors:** Use `const` constructors aggressively on immutable widgets and subtrees to eliminate unnecessary widget repaints.

---

## 4. State Management & Separation of Concerns

- **Zero Business Logic in UI:** Screens and widgets must only render state and forward user events to controllers or Riverpod providers.
- **State Feedback:**
  - Every asynchronous UI flow must handle **all three states**: Loading (skeleton/spinner), Error (clean banner or retry UI), and Success/Data.
  - Never leave a screen in an unhandled, blank, or frozen state during network delays or errors.

---

## 5. UI Verification Checklist

Before marking any UI task complete:
1. Run `flutter analyze` inside `driver_app/` to ensure no unused imports, deprecated widgets, or lint issues.
2. Verify widgets are cleanly decoupled and easy to read.
3. Check for absence of hardcoded colors, duplicate strings, or arbitrary inline styling.
