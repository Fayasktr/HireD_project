# Approvals Queue SLA (3-Hour Operating-Hours Rule)

This document explains how the **Approvals Queue SLA** and **Lead/Head escalation** work across the backend and Admin Panel (PRD **FR-406**).

---

## 1. Operating-Hours SLA Clock

- **Configuration (`backend/src/config/env.config.ts`):**
  - `OPERATING_HOURS_START` (default `09:00`)
  - `OPERATING_HOURS_END` (default `21:00`)
  - `APP_TIMEZONE` (default `Asia/Kolkata`, IST `UTC+05:30`)
  - `LEAVE_ESCALATION_SLA_MINUTES` (default `180` — 3 hours)
- **Calculation (`backend/src/shared/utils/operating-hours.util.ts`):**
  - `calculateOperatingElapsedMs(createdAt, now, config)` counts only elapsed time inside daily operating hours (`09:00–21:00 IST`).
  - `calculateOperatingDueAt(createdAt, slaMs, config)` computes the exact UTC `slaDueAt` timestamp when 3 operating hours will elapse (rolling over to `09:00 IST` the next morning if created in the evening or after hours).

---

## 2. Backend Escalation Sweep & Dashboard Alerts

- **Persistence (`backend/prisma/schema.prisma`):**
  - `ApprovalRequest.slaEscalatedAt` (`TIMESTAMPTZ`, nullable) records when an overdue approval was escalated.
- **Background Job (`backend/src/jobs/approval-escalation.job.ts`, registered in `server.ts`):**
  - Runs every **5 minutes** via `ApprovalsService.runEscalationSweep()`.
  - Finds `PENDING` approvals with `slaEscalatedAt IS NULL` whose operating-hours elapsed time `>= 180 minutes`.
  - Atomically claims each record (`markEscalatedAtomic`) so escalations are idempotent and never fire duplicate notifications.
  - Sends an `APPROVAL_SLA_ESCALATION` bell notification to active **`LEAD_HEAD`** admins in the approval's region (excluding the maker), falling back to active **`SUPER_ADMIN`**s if no regional `LEAD_HEAD` is assigned.
- **Dashboard Alert (`backend/src/modules/admin-dashboard/`):**
  - Counts pending escalated approvals (`slaEscalatedAt IS NOT NULL`) and surfaces a critical **`Overdue Approval SLA Escalations`** alert card linking directly to `/approvals`.

---

## 3. Admin Panel Display

- **API DTO (`ApprovalResponse`):** Returns `slaDueAt`, `slaBreached`, and `slaEscalatedAt` on every approval record.
- **Table (`ApprovalsTable.tsx`):**
  - `PENDING` items within SLA show an indigo countdown badge (`1h 6m left` / `42m left`).
  - Breached items show a red **`SLA Breached`** badge, plus an amber **`Escalated to Lead/Head`** badge once `slaEscalatedAt` is stamped.
  - Resolved items (`APPROVED` / `REJECTED`) display `—`.
- **Live Ticker (`ApprovalsPage.tsx`):** Refreshes the clock every 60 seconds so countdowns and the `SLA Breached` KPI count stay live.
- **Audit Info Modal (`ApprovalDetailModal.tsx`):** Displays the `SLA Escalated` timestamp in IST when present.
