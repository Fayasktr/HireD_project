# HireD Architectural Specification — Google Routes Distance, ETA & Odometer Tolerance

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-011` |
| **Title** | Google Routes Distance, ETA & Odometer Tolerance: Route Estimation & Discrepancy Governance |
| **Version** | `2.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Backend Engineers, Operations Leads, QA Engineers |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`backend/tests/unit/google-routes-tolerance.test.ts`](../../backend/tests/unit/google-routes-tolerance.test.ts), [`backend/src/modules/trip-odometer/`](../../backend/src/modules/trip-odometer/), [`b2b-portal/src/pages/BookDriverPage.tsx`](../../b2b-portal/src/pages/BookDriverPage.tsx) |
| **Cross-References** | [`postgresql-relational-acid.md`](./postgresql-relational-acid.md), [`README.md`](./README.md) |

---

## 1. Architectural Rationale: Automated Billing Guardrails

In commercial fleet logistics, driver-reported odometer readings can diverge from expected route distances due to detours, traffic, or input errors. Relying solely on manual spot-checks leaks revenue or delays invoicing. HireD pairs **Google Maps / Routes distance & travel-time estimation** with **backend tolerance checks** and an **Admin Odometer Discrepancy Review Desk**.

```mermaid
flowchart TD
    B2B["B2B Portal Booking<br/>(Pickup, Drop, Route ETA & Distance)"] -->|"Estimate Fare & Credit"| EST["ClientPriceChart + CompanyCredit"]
    CLOSE["Driver Trip Closure<br/>(Start & End Odometer)"] --> TOL["Google Routes Tolerance Check"]
    TOL -->|"Within Tolerance"| AUTO["Auto-Snapshot TripCommercial"]
    TOL -->|"Variance Flagged"| DESK["Admin Odometer Discrepancy Desk"]
    DESK -->|"Accept or Adjust Distance"| REPRICE["Re-price TripCommercial Atomically"]
```

---

## 2. Key Engineering Invariants

1. **Pre-Booking Transparency:** B2B partners see estimated route travel time and fare breakdowns (`EXCESS_KM`, `PROGRESSIVE`, `TOTAL_KM`) before submitting requests.
2. **Tolerance-Based Flagging:** Closed trips whose odometer distance deviates beyond configured route tolerance are flagged for Admin review rather than silently misbilling.
3. **Audited Re-Pricing:** When an Admin resolves a discrepancy (`ACCEPT` or `ADJUST`), `TripCommercial.tripAmount` is re-priced atomically from the verified distance without mutating unrelated historical trips.
