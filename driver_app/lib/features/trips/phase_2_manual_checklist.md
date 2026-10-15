# Phase 2 Manual Test Checklist — Trip Management

Do **not** automate these (device / OS / visual). Run by hand on a real device or emulator before release.

## Device integrations

- [ ] **Open in Maps** opens Google Maps directions from pickup to destination
- [ ] When Maps cannot launch, a snackbar is shown (rule 17)
- [ ] **Call contact** opens the phone dialer with the correct number
- [ ] When the dialer cannot launch, a snackbar is shown (rule 17)
- [ ] **Start trip** opens the camera / selfie capture
- [ ] Cancelling the camera / selfie leaves the trip Assigned (rule 3)
- [ ] OS **camera permission** dialog appears on first use; Deny is handled without crash
- [ ] OS **location permission** dialog appears when location is requested on start/close (Phase 3+); Deny does not block start (rule 4)

## Visual / layout (not unit-tested)

- [ ] Trip details map preview shows markers and fits both points
- [ ] Trip card variants match Assigned / Ongoing / locked designs
- [ ] Completion screen confetti and payout amount render correctly
- [ ] No overflow on a small phone (~360×640) or large phone

## Realtime (manual until WebSocket details exist)

- [ ] New assignment appears on the trips list without restarting the app
- [ ] Reassigned trip disappears; if viewing details, a message is shown and navigation goes back (rule 10)
