# Phase 2 Manual Checklist — Trip History

Items excluded from automated tests (device / layout / auth shell).

## List

- [ ] Long pickup/destination/company names ellipsize; card does not overflow at 360×640 and large text
- [ ] Times and period months match the device local time zone
- [ ] Bottom nav History tab stays active when returning from details
- [ ] Scroll position and filter/period preserved after popping details
- [ ] 401 on history API is handled by the shared auth/session flow (not a History-specific error card)
- [ ] Real-time event while scrolled deep does not jump scroll position (once WS is wired in Phase 3)

## Details

- [ ] Screen has no edit / dispute / raise-concern / add-expense actions
- [ ] Customer phone, selfie, and location/map never appear
- [ ] Receipt viewer: pinch zoom, close, loading spinner, retry on image failure
- [ ] Large text / TalkBack: header semantic label and timeline step announcements
- [ ] Opening from Wallet with trip id only (no list summary) shows full skeletons then content

## Visual / theme

- [ ] Colors and type match theme tokens on list cards, period sheet, and details cards
- [ ] Skeleton shimmer is subtle and does not overflow
