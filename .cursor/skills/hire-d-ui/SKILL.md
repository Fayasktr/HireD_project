---
name: hire-d-ui
description: Design system and screen rules for the HireD driver app (Flutter). Use whenever creating, changing, or reviewing ANY screen, widget, dialog, sheet, or state in the HireD driver app, so new UI matches the existing app instead of inventing new styles. Triggers: "new screen", "add a screen", "design this page", "HireD UI", "driver app UI", any request that produces driver-app layout, colors, typography, or components.
---

# HireD Driver App UI Skill

Audience: drivers of an outsourced-driver company, using the app between jobs, often one-handed, outdoors, mid-trip. The app must feel calm, trustworthy, and fast to read. Quality comes from restraint and consistency, not decoration.

## 0. How to use this skill

1. Before designing, name the screen's single job and its single primary action.
2. Build from the components in section 5. Do not invent a new component if one fits.
3. Only use tokens from sections 1-4. Never introduce a raw hex, font, radius, or spacing value.
4. Run the checklist in section 9 before finishing.
5. If the request needs something this skill does not cover, extend it in the same style and say what you added.

## 1. Color tokens (locked, never change)

Brand: primary #6F2794, primaryDark #56027B, brandAubergine #4A1566, brandDeep #230733, onPrimary #FFFFFF.

Surfaces: bg #F7F5F9, surface #FFFFFF, surfaceAlt #F1EEF5, surfaceSelected = primary at 8% on white, overlayScrim = brandDeep at 55%.

Text: textPrimary #1C1424, textSecondary #6B6476, textMuted #9D97A6 (12sp+ non-essential only), textDisabled #C7C2CE, textLink = primary.

Borders: borderDefault #E6E1EC, borderStrong #D3CBDC, borderFocus = primary.

Status sets (text / background): Success #136B41 / #E6F6EE. Warning #8A5A14 / #FFF6E5. Error #A52727 / #FDEBEB. Info #1F4F9E / #EAF1FD. Neutral textSecondary / surfaceAlt. Never use color alone: pair with an icon and a word.

Disabled: bg #ECE9F0, text #B7B1C1, border #DDD8E4. Skeleton: base #ECE8F2, highlight #F7F5FA.

Rules: primary appears only on things the driver can act on or the brand itself (buttons, links, active nav, selected chips, focus, progress fill, notification badge). Never as a background for passive content.

**Gradients (project override):** Gradients are allowed in exactly one place: the wallet summary card (brandAubergine → brandDeep, 135 degrees). Primary action buttons use solid `primary` fill (pressed deepens toward `primaryDark`). Do not use full-screen gradients, map scrim gradients, or decorative route gradients. Nowhere else.

## 2. Typography

Plus Jakarta Sans for headlines and money. Inter for body, labels, buttons. JetBrains Mono for anything that must align: OTP, trip codes, driver ID, transaction IDs, masked account numbers, amounts in lists.

| Role | Font | Size/Line | Weight |
|---|---|---|---|
| Display | Jakarta | 32/40 | 700, tracking -0.02em |
| H1 | Jakarta | 24/32 | 700 |
| H2 | Jakarta | 20/28 | 700 |
| H3 | Jakarta | 17/24 | 600 |
| Body L | Inter | 16/24 | 400 |
| Body M | Inter | 14/20 | 400 |
| Field label | Inter | 13/18 | 500 |
| Caption | Inter | 12/16 | 400 |
| Badge/chip | Inter | 12/16 | 600 |
| Overline | Inter | 11/14 | 600, uppercase, tracking 0.06em |
| Mono L | JetBrains Mono | 20/28 | 600 |
| Mono M | JetBrains Mono | 14/20 | 500 |

Minimum text size is 14sp for anything the driver must read to act.

## 3. Spacing, radius, elevation, touch

Spacing: 4, 8, 12, 16, 20, 24, 32, 40, 48. Screen margin 16. Card padding 16. Related items 8. Sections 24-32.
Radius: sm 8, md 12 (buttons, inputs), lg 16 (cards), xl 20 (hero cards, dialogs), pill 999, sheet 28 (top corners).
Elevation: 0 flat; 1 resting card `0 1px 3px rgba(28,20,36,.06)`; 2 raised `0 4px 12px rgba(28,20,36,.10)`; 3 sheets/dialogs `0 8px 24px rgba(28,20,36,.16)`.
Touch targets: 48x48 minimum (44 for icon buttons). Pad the hit area, never shrink it.

## 4. Icons and motion

One outline icon family, 1.5px stroke. Filled only for the active nav icon and small status dots. Sizes: 16 inline with captions, 20 inline with body/buttons, 24 standalone, 32 empty states, 56 hero. No emoji. Icon color always from a text or status token.

Motion only where it explains cause and effect. Press 100-120ms scale 0.98. Screen 250ms. Sheet 220ms. Toast 200ms. Skeleton shimmer 1200ms loop. Nothing over 400ms. Respect reduced-motion (cross-fade instead).

## 5. Components (build from these)

- Buttons: height 52, radius md. Primary uses solid primary fill; pressed deepens toward primaryDark. Secondary (surface, 1.5px borderStrong), Destructive inline (surface, errorText border), Destructive confirm (errorText fill), Text link. Compact variant height 40 inside cards. Exactly one primary button visible per screen. Loading = same-size button with a centered 20px spinner.
- Text field: height 52, radius md, surfaceAlt fill, 1px borderDefault; focus 1.5px primary on surface; error 1.5px errorText plus message with alert glyph. Label above (never placeholder-only). Validate on blur. Phone field has a fixed "+91" segment.
- OTP row: 6 boxes 48x56, 8 gap, Mono L. Error = red border + 150ms shake + helper text naming the problem.
- Status badge: pill, height 24-28, padding 10x4, from a status set, always a word.
- Filter chip: pill, default surfaceAlt, selected surfaceSelected with 1px primary border.
- Card: surface, radius lg, 1px borderDefault, elevation 1, padding 16.
- Trip card: code (Mono M) + badge, time, compact route timeline, company, distance/ETA chips, divider, action row (compact buttons: Add expense / Close trip when ongoing). Do **not** show Raise a concern — the concern system is removed. When an action is not allowed, hide it and say why in one muted line; never leave a silently disabled button.
- Route timeline: hollow circle (origin) to filled circle (destination), 1px dashed borderStrong line.
- Transaction tile: 36px category icon tile, description (Body M 600), reference (Mono M), date (Caption muted), amount right (Mono M 700). Status badge only when On hold or Not credited. No running balance.
- Document card, evidence photo slot (square, dashed when empty, retake button when filled), step progress (4px track, primary fill), accordion row (56 high, chevron rotates 200ms).
- Bottom sheet: radius 28 top, 36x4 handle, padding 20-24, max height 85%, scrim behind. Confirm dialog: centered, radius xl, padding 24, max width 320, two equal buttons.
- Snackbar: radius md, brandDeep fill (errorText for destructive), 3.5s auto-dismiss, sits 12 above CTA/nav.
- List states, always all four: skeleton matching real geometry, empty (icon + H3 + Body M + optional action), error + Retry, offline banner (Warning set, never a full-screen takeover).
- Bottom nav: 64 + safe area, 24px icons, 11sp labels, active = filled icon + primary; route tabs by key not index.

## 6. Layout recipes

- Screen = app bar (back chevron + title) or large H1, then content on bg with 16 margins, then one pinned primary CTA above the safe area when the screen has an action.
- Priority order: what the driver most needs first. Lead with status or amount, then the one action, then supporting detail.
- Detail screens: summary header, then at most two always-open cards, then collapsible accordions for the rest.
- Lists on a home screen show at most 5 items plus "View all". Full lists live on their own pushed screen with filters, month grouping, and a load-more footer.
- A list row that has more to tell opens a detail screen; do not cram every field into the row.
- Forms: one column, 16 gap, labels above, CTA pinned, disabled until valid, errors inline after blur, failures as snackbar so the form stays visible.
- Sheets for short tasks (reasons, confirmations, pickers). Full screens for multi-step or long content.

## 7. Domain patterns (use these exact treatments)

Payout states (derived, never invented): Credited (Success), Paid out (Neutral/Success), On hold (Warning, amount in textSecondary, no sign), Not credited (Error, amount struck through in textMuted). Say "Not credited", not "Failed".

Distance check (trip history details): card with three-step tracker (Explanation requested, Explanation submitted, Admin decision), the driver's own explanation as a read-only quote block, odometer vs tracked distance in Mono M. States: Explanation needed (Warning, "Add explanation" button), Under review (Warning), Accepted (Success), Rejected (Error, admin note quoted, Contact support). Never show discrepancy percentage or thresholds.

Notifications: bell in header with count badge (primary fill); opens a bottom sheet with "Mark all as read", NEW and EARLIER groups, unread = surfaceSelected + dot + weight 600 title. No delete, no clear-all.

Wallet: Earnings home (summary card + 5 recent + View all) > All transactions (chips, month groups, load more) > Transaction detail.

Trip history details order: header, payout card, review status card (if any), then accordions for trip details and expenses.

Onboarding address (manual): permanent + current residential fields (house, street/area, district, state, 6-digit PIN) with optional "same as permanent"; labels above fields; pinned Continue; step progress under the app bar. No map picker.

## 8. Voice

Plain, short, specific. State the reason for any blocked action. Buttons are verbs ("Start trip", "Add explanation"). Errors say what happened and what to do. No exclamation marks, no jargon, no blame.

## 9. Pre-delivery checklist

- Only tokens from this file; no raw hex or off-scale spacing.
- One primary action; one job per screen.
- All four list states and the loading/error states for every async area.
- Every status has color + icon + word.
- Touch targets 44-48; text at least 14sp for actionable content.
- No decorative full-screen gradient, no emoji, no mixed icon styles. Gradient only on the wallet summary card; primary CTAs use solid primary.
- Home screens show a summary, not a full list.
- Hidden or blocked actions explain why in one line.
- Contrast: textMuted never carries essential info.
- Logo: supplied SVG only, minimum 72 wide, white variant on brandDeep/gradient surfaces.

## 10. Performance (rebuilds)

- Rebuild only the widget whose data changed. Prefer ListenableBuilder / ValueListenableBuilder / BlocBuilder(buildWhen) / Riverpod select around the smallest subtree.
- Typing in a field must not rebuild maps, lists, or headers.
- Loading flags should rebuild the CTA or status strip, not the whole scaffold.
