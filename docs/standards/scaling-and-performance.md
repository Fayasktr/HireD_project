# HireD Engineering Governance — Scaling & Performance Engineering: High-Concurrency & Production Resilience Guide

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-STD-004` |
| **Title** | Scaling, High-Concurrency Capacity Planning & Production Resilience Guide |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | All Software Engineers, Systems Architects, DevOps Engineers, Performance QA Leads |
| **Classification** | Canonical Engineering Standard |
| **Owner (Role)** | Principal Systems Architect & Lead DevOps Engineer |
| **Review Cycle** | Quarterly / Load Test Benchmark Audit |
| **Last Updated** | 28 October 2026 |
| **Target Architecture** | Node.js 20+ (Modular Monolith) + Express 4.21 + PostgreSQL 15 (Docker Port `:5433`) + Prisma ORM |
| **Local Ports** | Backend `:3000`, Admin Web `:5173`, B2B Web `:5174`, PostgreSQL `:5433` |
| **Capacity Target** | 1,000 to 10,000 Daily Active Users (DAU) across Admin, B2B Clients & Field Drivers |
| **Verification Gate** | 118 test files, 2,390 automated tests (100% pass), 0 TypeScript compilation errors (`tsc --noEmit`) |

---

## 1. Executive Summary & Plain-English Mental Model

### 1.1 The Purpose of This Specification
High throughput in commercial fleet logistics is not achieved by indiscriminately buying larger cloud servers; it is achieved through deterministic capacity planning, bottleneck elimination, and defensive concurrency engineering. A logistics platform must simultaneously process high-frequency GPS telemetry, execute zero-loss financial transactions, isolate corporate tenants, and protect against distributed brute-force attacks without degrading user response times.

This guide provides the mathematical capacity analysis, architectural bottleneck breakdown, and production strategies required to operate HireD flawlessly under a baseline of **1,000 Daily Active Users (DAU)**, with an engineering roadmap for scaling to **10,000 DAU** on standard cloud infrastructure.

---

### 1.2 Plain-English Mental Model: The High-Speed Freight Expressway & Toll Plaza

To understand how high concurrency is managed without gridlock, consider the analogy of a **High-Speed Freight Expressway** (such as the Bangalore NICE Road Expressway connecting Peenya to Electronic City):

```mermaid
flowchart TD
    subgraph Expressway["High-Speed Freight Expressway (Concurrency Management)"]
        Plaza["Express Toll Plaza<br/>(Rate Limiter & Honeypots)"]
        Weighbridge["Fast-Tag Automated Scales<br/>(Strict Zod Input Validation)"]
        ExpresswayLanes["Multi-Lane Divided Highway<br/>(PM2 Multi-Core Clustering)"]
        OffloadingDesk["Dedicated Cargo Bypass<br/>(S3 Direct Presigned Uploads)"]
        FreightYard[("Relational Freight Terminal<br/>(PostgreSQL :5433 & Row Locks)")]
        
        Plaza --> Weighbridge --> ExpresswayLanes
        ExpresswayLanes -.->|"Large Documents"| OffloadingDesk
        ExpresswayLanes --> FreightYard
    end
```

1. **The Fast-Tag Toll Gates (Rate Limiting & Anti-Bot Traps):** Vehicles cannot enter the highway in an uncontrolled surge. Automated gates meter entry rates and immediately divert suspicious, untagged vehicles into an inspection holding area (anti-bot honeypots).
2. **The Automated Weighbridge (Zod `.strict()` Validation):** Overweight or hazardous trucks with undeclared cargo are rejected at the ramp before they enter traffic lanes, ensuring they never cause a breakdown on the highway.
3. **Multi-Lane Expressway (Multi-Core PM2 Clustering):** Rather than forcing all freight down a single narrow lane (a single-threaded Node.js process), traffic is distributed across multiple parallel express lanes (worker processes across CPU cores).
4. **Dedicated Bypass Ramps (S3 Direct Uploads):** Heavy shipping containers (5 MB driver licenses, KYC dossiers, and delivery receipts) are never processed directly in the main toll booth; they bypass the highway via dedicated freight rail spurs (AWS S3 presigned URLs), leaving the road open for fast telemetry cars.
5. **The Freight Terminal Switches (PostgreSQL ACID Row Locks):** In the rail yard, two switch engines never occupy the exact same track segment simultaneously (`SELECT ... FOR UPDATE`), preventing catastrophic derailments during driver dispatch or wallet settlements.

---

## 2. Capacity Planning: The Mathematics of 1,000 DAU

### 2.1 User Segmentation & Activity Breakdown
In HireD, a baseline of 1,000 DAU distributes across our four active surfaces:

* **700 Active Field Drivers ([`driver_app/`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/driver_app)):** Mobile application on duty, accepting dispatches, logging trip expenses, uploading KYC dossiers, transmitting live GPS tracking telemetry, and verifying destination OTPs.
* **250 B2B Partner Portal Users ([`b2b-portal/`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/b2b-portal)):** Booking chauffeur orders, tracking active shipments live on interactive maps, downloading verified invoices, and managing corporate vehicles.
* **50 Admin Operations Staff ([`admin-panel/`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/admin-panel)):** Monitoring live dispatch triage, reviewing driver documents, executing mid-transit vehicle replacements (`PATCH /replace-vehicle`), and signing off on dual-admin statements (`INV-4`).

---

### 2.2 Empirical Request Volume Calculations

| User Segment | Active Count | Average Actions / Day | Daily Total Requests | Peak 4-Hour Traffic Window (60%) | Peak Requests / Sec (RPS) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Field Drivers (Standard Actions)** | 700 | 120 (duty toggle, accept, selfies, OTP, expenses) | 84,000 reqs | 50,400 reqs | **3.5 req/s** |
| **Field Drivers (GPS Live Telemetry)** | 700 | Throttled (1 ping / 30 sec over 8h duty) | 672,000 reqs | 403,200 reqs | **28.0 req/s** |
| **B2B Corporate Clients** | 250 | 80 (order creation, live polling, statements) | 20,000 reqs | 12,000 reqs | **0.83 req/s** |
| **Admin Operations Staff** | 50 | 300 (live map polling, triage, approvals) | 15,000 reqs | 9,000 reqs | **0.63 req/s** |
| **Total Across System** | **1,000** | — | **~791,000 req/day** | **~474,600 reqs** | **~33.0 req/s (Peak)** |

---

### 2.3 Express.js Reality Check: What Can Express Handle?
* A single Node.js / Express process on a modest **1 vCPU / 2 GB RAM** instance handles **1,500 to 3,000 simple JSON requests per second** when database queries are indexed.
* Our system-wide peak load at 1,000 DAU is **~33 requests per second** (or ~50 RPS during an unexpected 1.5x traffic surge).
* **Conclusion:** 1,000 DAU consumes less than **3% of a single Express process's maximum computational bandwidth**. Express will not break a sweat if engineered cleanly and protected against unindexed queries and blocking operations.

---

## 3. The 7 Production Bottlenecks & Failure Modes

Even though 33 RPS is computationally modest, an un-optimized Express backend can easily freeze, leak memory, or crash entirely under 1,000 DAU due to the following **7 architectural failure modes**:

```
                       SEVEN PRODUCTION BOTTLENECK VECTORS
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ 1. Telemetry Flood: 700 unthrottled drivers pinging every second = 700 req/s.         │
│ 2. PostgreSQL Connection Exhaustion: Multiple workers exceeding PostgreSQL max_conns.  │
│ 3. CPU Starvation via Password Hashing: Heavy Argon2id computations blocking Libuv.    │
│ 4. Single-Threaded Process Crash: An unhandled rejection terminating the entire server.│
│ 5. Memory Spikes from File Uploads: 5 MB KYC images buffered in Node.js RAM.           │
│ 6. Database Lock Contention: Long-lived transactions holding pessimistic row locks.    │
│ 7. Missing Composite Indices: Unindexed tenant queries executing full table scans.     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. The 8 High-Performance Production Strategies

### Strategy 1: Multi-Core Process Clustering (PM2)
By default, Node.js runs on a single event loop. On a 4-core server, running without a cluster leaves 75% of CPU capacity completely unused. Furthermore, if an unexpected error occurs, a standalone process restarts abruptly, dropping active HTTP connections.

**Production Solution:** Deploy using **PM2** in cluster mode. PM2 automatically spawns one worker process per CPU core, shares port `:3000` via round-robin socket balancing, and provides zero-downtime rolling reloads.

#### `ecosystem.config.cjs`
```javascript
module.exports = {
  apps: [
    {
      name: 'hired-backend',
      script: './dist/server.js',
      instances: 'max', // Spawns 1 worker per CPU core
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '800M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        UV_THREADPOOL_SIZE: 16 // Allocates threadpool for Argon2id hashing & crypto
      }
    }
  ]
};
```

---

### Strategy 2: Deterministic PostgreSQL Connection Pool Optimization
PostgreSQL Alpine defaults to `max_connections = 100`. If 4 PM2 cluster workers each open unbounded Prisma client pools, the database will quickly reject connections with:  
`FATAL: remaining connection slots are reserved for non-superuser connections`.

**Production Solution:** Size the connection pool deterministically according to the formula:
$$	ext{Pool Size per Worker} = \left\lfloor rac{	ext{PostgreSQL Max Connections} - 	ext{Admin Buffer (20)}}{	ext{Number of PM2 Workers}} ightfloor$$

For a 4-core server with `max_connections = 100`:
$$	ext{Pool Size} = rac{100 - 20}{4} = 20 	ext{ connections per worker}$$

In Prisma, configure the connection pool limit directly in the connection URL (`DATABASE_URL`):
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/hired_db?schema=public&connection_limit=20&pool_timeout=10"
```

---

### Strategy 3: Offloading CPU-Intensive Hashing (Argon2id & SHA-256)
Password hashing is deliberately designed to be computationally and memory expensive to resist GPU-based cracking. In HireD, we enforce **Argon2id** with memory-hard parameters. If run naively on the main thread, a burst of 20 concurrent logins will block the Node.js event loop, delaying driver telemetry responses by hundreds of milliseconds.

**Production Solution:**
1. Configure `UV_THREADPOOL_SIZE=16` in the PM2 configuration so Libuv handles Argon2id off the main event loop.
2. For short-lived tokens, destination OTPs, and email verification tokens, use **SHA-256** (`crypto.createHash('sha256')`), which executes in under 0.05 milliseconds without blocking the event loop.

```typescript
// backend/src/shared/security/password-hasher.ts
import argon2 from 'argon2';

export class PasswordHasher {
  // Enforces OWASP-recommended Argon2id parameters
  static async hash(plaintext: string): Promise<string> {
    return argon2.hash(plaintext, {
      type: argon2.argon2id,
      memoryCost: 65536, // 64 MB
      timeCost: 3,       // 3 iterations
      parallelism: 1,
    });
  }

  static async verify(hash: string, plaintext: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plaintext);
    } catch {
      return false; // Fail-closed on corrupted hash
    }
  }
}
```

---

### Strategy 4: S3 Presigned URL Direct Uploads (Zero-RAM File Storage)
When a driver uploads a 5 MB photo of a Driving Licence, PAN Card, or delivery fuel receipt, buffering that multipart payload inside Node.js RAM consumes 50 MB to 100 MB of heap during base64 decoding and stream parsing. If 20 drivers upload simultaneously, Node.js will trigger `JavaScript heap out of memory` and crash.

**Production Solution:** The backend **never** accepts large binary file buffers directly. Instead:
1. The client requests a presigned upload URL from the backend: `POST /api/v1/driver/documents/presign-upload`.
2. The backend generates a time-limited (15-minute) cryptographic AWS S3 presigned PUT URL.
3. The mobile app or web portal streams the binary payload directly to S3.
4. The client notifies the backend of completion with the resulting S3 key.

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Driver App (Flutter)
    participant API as Backend (:3000)
    participant S3 as AWS S3 Private Bucket
    
    Driver->>API: POST /api/v1/driver/documents/presign-upload { docType: "DRIVING_LICENCE" }
    API->>API: Authorize driver & generate S3 key
    API-->>Driver: 200 OK { presignedUrl: "https://s3.../doc.jpg", key: "kyc/..." }
    Driver->>S3: PUT /kyc/... (Binary Stream directly to S3)
    S3-->>Driver: 200 OK (Upload confirmed)
    Driver->>API: POST /api/v1/driver/documents/confirm { key: "kyc/..." }
    API->>API: Store S3 key in driver_documents table
    API-->>Driver: 200 OK (Document registered)
```

---

### Strategy 5: Telemetry Throttling & In-Memory Geospatial Caching
If 700 drivers transmit GPS coordinates every second, the backend must process 700 RPS, generating 42,000 database writes per minute. This will quickly saturate PostgreSQL disk I/O.

**Production Solution:**
1. **Client-Side Throttling:** The Flutter mobile app transmits telemetry pings at an adaptive frequency: 1 ping every 10 seconds while moving on highway corridors, and 1 ping every 60 seconds when stationary at a loading dock.
2. **In-Memory Caching:** GPS pings update an in-memory Redis or Node.js LRU cache for live admin dashboard display, flushing historical breadcrumbs to the database in batches every 5 minutes.

---

### Strategy 6: Pessimistic Row Locking & Idempotent Transactions
During driver dispatch or payout settlement, two dispatchers might attempt to assign the same driver to different trips at the exact same millisecond. Without defensive locking, both transactions would succeed, creating an impossible double-booked driver state.

**Production Solution:** Wrap multi-entity updates in `prisma.$transaction` and execute pessimistic row locks (`SELECT ... FOR UPDATE`):

```typescript
// backend/src/modules/admin-orders/repositories/admin-orders.repository.ts
export async function assignDriverWithPessimisticLock(
  orderId: string,
  driverId: string,
  tripId: string
): Promise<Trip> {
  return prisma.$transaction(async (tx) => {
    // 1. Lock the driver profile row exclusively
    const [driver] = await tx.$queryRaw<Driver[]>`
      SELECT * FROM "drivers" 
      WHERE "id" = ${driverId}::uuid 
      FOR UPDATE
    `;

    if (!driver || driver.dutyStatus !== 'ONLINE') {
      throw new ConflictError('Driver is no longer online or available for assignment');
    }

    // 2. Lock and verify the order
    const [order] = await tx.$queryRaw<Order[]>`
      SELECT * FROM "orders" 
      WHERE "id" = ${orderId}::uuid 
      FOR UPDATE
    `;

    if (order.status !== 'ACCEPTED') {
      throw new ConflictError('Order is not in an assignable state');
    }

    // 3. Create trip execution record and update statuses atomically
    return tx.trip.create({
      data: {
        id: tripId,
        orderId: order.id,
        driverId: driver.id,
        executionStatus: 'ASSIGNED',
      },
    });
  });
}
```

---

### Strategy 7: Composite Indexing Across the 37 Prisma Models
With 37 normalized relational models, queries that filter by multi-tenant foreign keys (`companyId`) and status enums (`executionStatus`) will degrade from 2ms to 500ms as table rows grow past 100,000 records unless covered by composite B-Tree indices.

**Production Solution:** Maintain composite indices on high-frequency query paths in [`schema.prisma`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma):

```prisma
model Order {
  id              String       @id @default(uuid()) @db.Uuid
  companyId       String       @map("company_id") @db.Uuid
  status          OrderStatus  @default(RECEIVED)
  pickupDateTime  DateTime     @map("pickup_datetime")
  createdAt       DateTime     @default(now()) @map("created_at")

  company         Company      @relation(fields: [companyId], references: [id])

  // Composite index: accelerates multi-tenant order queries with status filtering
  @@index([companyId, status, pickupDateTime])
  @@map("orders")
}

model Trip {
  id               String              @id @default(uuid()) @db.Uuid
  orderId          String              @map("order_id") @db.Uuid
  driverId         String              @map("driver_id") @db.Uuid
  parentTripId     String?             @map("parent_trip_id") @db.Uuid
  executionStatus  TripExecutionStatus @default(UNASSIGNED) @map("execution_status")

  // Accelerates active trip queries by driver and status
  @@index([driverId, executionStatus])
  @@index([parentTripId])
  @@map("trips")
}
```

---

### Strategy 8: Fail-Closed Health Probes & Graceful Shutdown
In production Kubernetes or Docker environments, orchestrators must know whether a service is merely starting up, actively healthy, or deadlocked.

**Production Solution:** Implement segregated `/health` and `/ready` endpoints:
- **Liveness Probe (`/health`):** Fast check (returns `200 OK` in < 2ms). Proves the Express event loop is responding.
- **Readiness Probe (`/ready`):** Deep dependency check. Executes `SELECT 1` on PostgreSQL (port `:5433`). If the database connection is lost, returns `503 Service Unavailable`, preventing traffic from routing to a broken pod.

```typescript
// backend/src/shared/routes/health.routes.ts
router.get('/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'success', data: { database: 'UP' } });
  } catch (err) {
    res.status(503).json({ status: 'error', message: 'Database connection failed', code: 'DATABASE_UNAVAILABLE' });
  }
});
```

---

## 5. Performance Budgets & Production Latency SLAs

All endpoints in HireD adhere to strict Service Level Agreements (SLAs) enforced during automated load tests:

| Endpoint Category | Maximum P95 Latency | Maximum P99 Latency | Failure Rate Budget | Target Concurrency |
| :--- | :---: | :---: | :---: | :---: |
| **Authentication & Session Refresh** | < 150 ms | < 250 ms | < 0.01% | 50 concurrent logins |
| **Live Telemetry Ping (`POST /telemetry`)** | < 25 ms | < 50 ms | < 0.001% | 200 req/s sustained |
| **Order Triage & Dashboard Query** | < 50 ms | < 100 ms | < 0.01% | 50 concurrent admins |
| **Transactional Trip Dispatch (Row Lock)** | < 80 ms | < 180 ms | < 0.001% | 20 concurrent dispatches |
| **Destination OTP Verification & Closure** | < 60 ms | < 120 ms | < 0.001% | 30 concurrent closures |
| **Month-End Invoice Statement Generation** | < 300 ms | < 600 ms | < 0.01% | 10 concurrent requests |

---

## 6. Clickable File Links & Cross-References

- **System Operating Constitution:** [`GEMINI.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/GEMINI.md)
- **Monorepo Management Runbook:** [`monorepo-management.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/monorepo-management.md)
- **Universal Naming Conventions:** [`naming-conventions.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/naming-conventions.md)
- **Git Hygiene & Standards:** [`git-hygiene-and-standards.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/git-hygiene-and-standards.md)
- **Authoritative Database Schema:** [`schema.prisma`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma)
- **Master Validation Report:** [`validation-report.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/standards/validation-report.md)
