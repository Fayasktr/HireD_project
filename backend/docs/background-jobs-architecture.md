# Background Jobs Architecture & Simple Step-by-Step Flow

This document explains how the background scheduled tasks for **Driver Availability Prompts** and **Leave Request SLA Escalations** work, including simple real-world examples.

---

## 1. Mechanism: In-Process Timer vs. OS Cron

**We did not use an external OS-level cron (`crontab`) or a heavy Redis/BullMQ queue.**

Instead, following the existing architecture in the repository (e.g. [`monthly-statements.job.ts`](file:///home/britoreji/Desktop/Hackathon/CodeCrew/backend/src/jobs/monthly-statements.job.ts)), both jobs run as **in-process background timers** using Node.js `setInterval(...).unref()` initialized inside [`server.ts`](file:///home/britoreji/Desktop/Hackathon/CodeCrew/backend/src/server.ts) on server startup.

### Why this approach?
- **Lightweight & Self-Contained:** Zero extra infrastructure or external daemons needed.
- **Idempotent Database Guards:** Even if the server restarts or runs multiple ticks, database uniqueness constraints and status timestamps (`promptSentAt`, `escalatedAt`) guarantee no duplicate notifications or re-escalations.
- **Graceful Lifecycle:** Returns a cleanup handle `() => void` invoked during `SIGTERM` / `SIGINT` to gracefully stop polling on shutdown.

---

## 2. Real-World Walkthrough: The 6:00 PM Daily Availability Prompt

### Scenario:
We have two active drivers in Bangalore:
- **Ravi** (Regular active driver)
- **Suresh** (New driver; Admin already configured his first week schedule to work tomorrow)

### Timeline & How the Background Job Ticks:
The background timer wakes up inside the server every **60 seconds**.

* **5:59 PM IST:**  
  The clock wakes up and checks: *"Is it 6:00 PM yet?"* &rarr; No. It immediately goes back to sleep.
* **6:00 PM IST:**  
  The clock wakes up: *"It is 6:00 PM IST!"*
  1. **Prepares the database for tomorrow:**
     - Checks Ravi: He has no entry for tomorrow. A new row is seeded:  
       `driver = Ravi, date = Tomorrow, responseStatus = NOT_MARKED, promptSentAt = NULL`
     - Checks Suresh: Suresh already has a first-week row created by Admin (`responseStatus = YES, promptSentAt = NULL`).
  2. **Dispatches FCM push notifications to phones:**
     - Ravi receives: *"Are you available tomorrow?"*
     - Suresh receives: *"You're scheduled tomorrow — still available?"*
  3. **Stamps the database:**
     - Sets `promptSentAt = 6:00 PM`.
* **6:01 PM IST:**  
  The clock wakes up again. It sees that `promptSentAt` is already set for tomorrow. **It skips sending anything.** Ravi and Suresh will **never** receive duplicate notifications if the server restarts or continues running.

---

## 3. What Happens When the Driver Responds?

Ravi opens the app and sees the availability popup with **[ YES ]** and **[ NO ]**.

### Scenario A: Ravi taps "YES"
1. Flutter app calls `PATCH /api/v1/driver/availability`.
2. Database updates Ravi's row to:
   - `responseStatus = YES`
   - `requestStatus = APPROVED`
3. **Dispatch outcome:** Ravi is officially **Available**. Operations can assign him trips tomorrow normally with no warnings.

---

### Scenario B: Ravi taps "NO" (Leave Request + 3-Hour SLA Escalation)
Ravi has a family function tomorrow and taps **"NO"** at **8:00 PM on Monday night**.

1. Flutter app calls `POST /api/v1/driver/leave-requests` with `{ "reason": "Family function" }`.
2. Database updates Ravi's row to:
   - `responseStatus = NO`
   - `requestStatus = PENDING`
   - `createdAt = Monday 8:00 PM`
3. An in-app alert is sent to HR and Operations: *"Ravi requested leave for tomorrow."*
4. **The 3-Hour Escalation Clock begins.**

---

## 4. How the 3-Hour Operating-Hours Escalation Works

The PRD mandates: **"HR has 3 hours to review leave requests, but the clock ONLY counts during office hours (9:00 AM – 9:00 PM IST)."**

The escalation background timer wakes up every **5 minutes** to inspect pending leaves.

### Step-by-Step Clock Timeline:
* **Monday 8:00 PM:**  
  Ravi submits leave. Office closes at 9:00 PM.
  - Between 8:00 PM and 9:00 PM = **1 hour of operating time elapsed**.
* **Monday 9:00 PM &rarr; Tuesday 9:00 AM (Overnight):**  
  Office is closed. **The clock pauses completely.**  
  Zero hours count during the night. The counter remains frozen at **1 hour**.
* **Tuesday 9:00 AM:**  
  Office opens. The clock resumes counting.
* **Tuesday 10:00 AM:**  
  1 hour (last night) + 1 hour (this morning) = **2 operating hours total**. (Not escalated yet).
* **Tuesday 11:00 AM:**  
  1 hour (last night) + 2 hours (this morning) = **3 OPERATING HOURS REACHED!**
  - If HR has not approved or rejected the leave yet, the background worker triggers:
    1. Sets `escalatedAt = Tuesday 11:00 AM`.
    2. Sends an **URGENT ESCALATION ALERT** to the **Lead / Regional Head**:  
       *"Alert: Ravi's leave request has been pending for over 3 working hours without action!"*

---

## 5. What if the Driver IGNORES the Notification?

Ravi doesn't tap YES and doesn't tap NO. He closes his phone.

- His database row stays: `responseStatus = NOT_MARKED`.
- Tomorrow, when Operations opens the Dispatch screen to assign a trip to Ravi:
  - If Ops tries to assign Ravi normally: **The backend blocks the assignment with HTTP 400: "Driver availability is NOT MARKED."**
  - To assign Ravi anyway, Ops must explicitly check the override box: **"Confirm Override"** (`opsOverrideConfirm: true`).
  - The assignment succeeds, but logs an operational warning (`DRIVER_AVAILABILITY_OVERRIDDEN`) so management has an audit trail that Ops bypassed the unconfirmed state.

---

## 6. Architecture Diagrams

### 6.1 Daily Prompt Flow (6:00 PM IST)

```mermaid
flowchart TD
    A["Timer ticks every 60s"] --> B{"Current local IST time >= 18:00?"}
    B -- No --> C["Do nothing, wait for next tick"]
    B -- Yes --> D["Target date = Tomorrow (Asia/Kolkata)"]
    D --> E["Find all ACTIVE drivers in DB"]
    E --> F["Seed missing rows in leave_requests via createMany(skipDuplicates: true)\n(responseStatus = NOT_MARKED, requestStatus = PENDING)"]
    F --> G{"Find candidate rows where promptSentAt == null\n(exclude admin-marked off: NO + APPROVED)"}
    G -- "NOT_MARKED drivers" --> H["Send multicast FCM push:\n'Are you available tomorrow?'"]
    G -- "Admin Week 1 YES drivers" --> I["Send multicast FCM push:\n'Confirm tomorrow shift'"]
    H --> J["Atomically update promptSentAt = NOW() in DB"]
    I --> J
```

### 6.2 3-Hour Escalation Flow (9:00 AM – 9:00 PM Operating Hours)

```mermaid
flowchart TD
    A["Timer ticks every 5 minutes"] --> B["Fetch pending leave requests\n(responseStatus = NO, requestStatus = PENDING, escalatedAt = null)"]
    B --> C["For each request:\nCalculate operating-hours elapsed ms using calculateOperatingElapsedMs()"]
    C --> D{"Operating-hours elapsed >= 3 hours (180 mins)?"}
    D -- No --> E["Skip (clock pauses overnight outside 09:00–21:00 IST)"]
    D -- Yes --> F["Atomic DB update:\nescalatedAt = NOW()"]
    F --> G["Find regional LEAD_HEAD staff (or fallback to SUPER_ADMIN)"]
    G --> H["Dispatch LEAVE_REQUEST_ESCALATED in-app alert"]
```

---

## 7. Server Lifecycle Code

Both scheduled timers are managed directly inside [`server.ts`](file:///home/britoreji/Desktop/Hackathon/CodeCrew/backend/src/server.ts):

```typescript
// Startup
const stopStatementsJob = startMonthlyStatementsJob(prismaService.client);
const stopAvailabilityPromptJob = startDriverAvailabilityPromptJob(prismaService.client);
const stopLeaveEscalationJob = startLeaveEscalationJob(prismaService.client);

// Graceful Shutdown (SIGINT / SIGTERM)
const shutdown = async (signal: string) => {
  stopStatementsJob();
  stopAvailabilityPromptJob();
  stopLeaveEscalationJob();
  ...
};
```
