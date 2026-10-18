# Phase 2 Manual Test Checklist — Availability

Do **not** automate these (device / OS / visual). Run by hand on a real device or emulator before release.

## Visual / layout

- [ ] Calendar matches the Availability design (month header, weekday row, legend)
- [ ] Today shows a purple outline; saved unavailable uses red fill; selected uses purple ring
- [ ] Trip-assigned days show a purple dot and cannot be selected
- [ ] Past days look muted and do not toggle
- [ ] No overflow on a small phone (~360×640) or large phone
- [ ] Selected chips wrap cleanly; footer stays above the bottom navigation

## Interactions (after Phase 3 wiring)

- [ ] Opening the tab loads from the backend (loading, then calendar)
- [ ] Pull/retry recovers after a failed load
- [ ] Save shows a success confirmation; Discard clears pending chips
- [ ] Month previous/next update the grid without losing the draft

## Out of scope for this feature

- [ ] Trip assignment itself (owned by Trip Management)
- [ ] Calendar notifications / OS calendar sync
- [ ] Real-time online presence
