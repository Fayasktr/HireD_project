# HireD — Operational Workflows & Logistics Runbook (`docs/workflows/`)

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD End-to-End Operational Logistics Workflows & Runbook |
| **Document Path** | [`docs/workflows/README.md`](./README.md) |
| **Primary Workflow Specification** | [`operational-workflows.md`](./operational-workflows.md) |
| **Surfaces Governed** | Admin Operations Desk, B2B Client Portal, Driver Mobile Application |
| **Target Audience** | Operations Dispatchers, Fleet Managers, Support Engineers, Systems Architects |
| **Version & Status** | v1.0.0 Production Baseline |
| **Last Updated** | October 2026 |

Welcome to the **HireD Operational Workflows Hub**. This directory documents the canonical end-to-end operational execution lifecycles coordinating corporate fleet owners, on-demand commercial drivers, and centralized platform dispatchers.

---

## 1. Directory Documentation Index

* **[End-to-End Operational Workflows (`operational-workflows.md`)](./operational-workflows.md):**  
  Detailed step-by-step operational workflows covering:
  1. **Order Intake & Confirmation:** Self-service B2B portal bookings and manual phone intake (`PHONE_WHATSAPP`).
  2. **Driver Allocation & Smart Dispatch:** Matching license capabilities (`LMV-TR`, `Medium Freight`, `Heavy HGV`) and shift availability.
  3. **In-Transit Execution:** Identity verification selfies, slide-to-start, live GPS location tracking, and roadside expense claims.
  4. **Roadside Breakdown & Fleet Swap:** Mid-transit **Pit-Stop Fleet Swap** (`PATCH /replace-vehicle`) and multi-trip recovery lifecycle.
  5. **Destination Delivery & Instant Wallet Settlement:** Recipient dock secret 6-digit drop OTP verification and atomic wallet credit.
  6. **Two-Person Monthly Invoicing (Rule INV-4):** Dual-admin independent verification and billing reconciliation.

---

## 2. The 5 Core Platform Workflows (At A Glance)

```mermaid
flowchart LR
    A["1. Order Intake<br/>(B2B / Phone)"] --> B["2. Driver Allocation<br/>(Capability Match)"]
    B --> C["3. In-Transit Execution<br/>(GPS & Expenses)"]
    C --> D["4. Destination Handshake<br/>(6-Digit Drop OTP)"]
    D --> E["5. Two-Person Invoicing<br/>(Rule INV-4 Sign-Off)"]
```

1. **Order Intake:** B2B Portal (`/book-driver`) or Admin Manual Desk (`source = 'PHONE_WHATSAPP'`).
2. **Dispatch & Allocation:** Central dispatch pairing drivers with company-owned fleet vehicles.
3. **Transit & Roadside Incident Triage:** Active transit monitoring, fuel/toll receipt uploads, and pit-stop vehicle swaps.
4. **Destination Handover:** Secret 6-digit drop OTP code entered by driver upon warehouse receipt, triggering immediate digital wallet credit.
5. **Month-End Invoicing:** Statement compilation by Admin 1, mandatory independent audit and verification by Admin 2 (`creator_admin_id != verifier_admin_id`).

---

## 3. Related Cross-Domain Specifications

* 📋 **Master User Stories Specification:** [`../user-stories/README.md`](../user-stories/README.md)
* 💼 **Business Rules & Use Cases:** [`../business-rules/business-rules-and-use-cases.md`](../business-rules/business-rules-and-use-cases.md)
* 📡 **Master API Reference & Swagger UI:** [`../api/README.md`](../api/README.md)
* 🗄️ **Database Schema & 37 Models:** [`../database/database-design-and-schema.md`](../database/database-design-and-schema.md)
* 🚀 **CI/CD Pipeline & Automated Delivery:** [`../ci-cd/README.md`](../ci-cd/README.md)
