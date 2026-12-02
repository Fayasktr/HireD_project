# HireD Architectural Specification — Auth Rate Limiting, 6-Role RBAC & Audit Governance

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-012` |
| **Title** | Auth Rate Limiting, 6-Role RBAC & Audit Governance: Brute-Force Defense, Maker-Checker & Trip Activity Logs |
| **Version** | `2.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Security Officers, Backend Engineers, Frontend Engineers, Compliance Auditors |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`backend/src/shared/middleware/rate-limit.middleware.ts`](../../backend/src/shared/middleware/rate-limit.middleware.ts), [`backend/src/shared/constants/staff-roles.ts`](../../backend/src/shared/constants/staff-roles.ts), [`backend/src/modules/trip-logs/`](../../backend/src/modules/trip-logs/), [`admin-panel/src/Features/Auth/Utils/Permissions.ts`](../../admin-panel/src/Features/Auth/Utils/Permissions.ts) |
| **Cross-References** | [`argon2id-password-hashing.md`](./argon2id-password-hashing.md), [`biometric-passkeys.md`](./biometric-passkeys.md) |

---

## 1. Architectural Rationale: Defense-in-Depth Beyond Login

Password hashing alone does not stop credential stuffing, privilege escalation, or unattributed operational edits. HireD enforces multi-layer governance across authentication, authorization, financial approvals, and operational auditing.

```mermaid
flowchart LR
    REQ["Incoming Request"] --> RL["Rate-Limit Middleware<br/>(Login & Password Reset)"]
    RL --> JWT["JWT + Tenant / Role Extraction"]
    JWT --> RBAC["6-Role RBAC Matrix<br/>(SUPER_ADMIN, ADMIN, HR, ACCOUNTS, LEAD_HEAD, OPS_EXEC)"]
    RBAC --> MC["Maker-Checker Approvals<br/>(Rate Cards, Credit Limits, Statements)"]
    MC --> LOG["TripActivityLog<br/>(Immutable Operational Audit Trail)"]
```

---

## 2. Key Engineering Invariants

1. **Endpoint Rate Limiting:** Protects admin and company login and password-reset endpoints against brute-force and abuse bursts (`rate-limit.middleware.ts`).
2. **6-Role Staff RBAC:** Enforced on both backend routes and frontend [Permissions.ts](../../admin-panel/src/Features/Auth/Utils/Permissions.ts) (`SUPER_ADMIN`, `ADMIN`, `HR`, `ACCOUNTS`, `LEAD_HEAD`, `OPERATIONS_EXECUTIVE`), including price-visibility and region scoping.
3. **Maker-Checker & Two-Person Rule:** Non-admin proposals (such as client price-chart or credit-limit adjustments) route to an approval queue, and monthly statement verification enforces `creator_admin_id <> verifier_admin_id`.
4. **Trip Activity Audit Trail:** `TripActivityLog` records actor identity, role, timestamps (IST display / UTC storage), and driver handoff transitions across the trip lifecycle.
