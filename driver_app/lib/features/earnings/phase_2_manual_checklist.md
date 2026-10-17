# Phase 2 Manual Test Checklist — Wallet

Do **not** automate these. They are visual, or they are not part of the two wallet reads. Run them by hand on a device or emulator before release.

## Visual / layout

- [ ] Wallet header, auto-settled pill, purple totals card, share notice, transaction rows, and the offline settlement note match the wallet design
- [ ] This month menu opens and shows **This month**
- [ ] No overflow on a small phone (~360×640) or a large phone
- [ ] Loading skeleton, empty copy, and error copy are readable

## Out of scope for automation

- [ ] There is no map, dialer, camera, or OS permission on this screen
- [ ] There is no realtime wallet event to watch
- [ ] The Phase 1 disabled preview is not a product rule; do not treat it as a required state
