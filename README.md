# HireD Commercial Fleet & On-Demand Driver Workforce Platform

HireD is an on-demand commercial fleet logistics and driver workforce platform. It connects B2B corporate clients, commercial drivers, and central operations through a unified software platform.

---

## 1. Monorepo Applications

The repository contains four primary applications:

| Application | Directory | Tech Stack | Description |
| :--- | :--- | :--- | :--- |
| **Backend API** | [`backend/`](./backend/) | Node.js, Express, TypeScript, Prisma, PostgreSQL | Modular monolith service exposing REST APIs. 21 feature modules mounted. |
| **Admin Operations Panel** | [`admin-panel/`](./admin-panel/) | React 19, Vite, TypeScript, Tailwind CSS, Zustand | Web application for dispatchers, operations admins, and super admins. |
| **B2B Corporate Portal** | [`b2b-portal/`](./b2b-portal/) | React 18, Vite, TypeScript, Tailwind CSS | Self-service web portal for corporate clients to register vehicles and book drivers. |
| **Driver Mobile App** | [`driver_app/`](./driver_app/) | Flutter 3.x, Dart | Mobile app for commercial drivers (onboarding, trips, expenses, wallet). |

---

## 2. Quick Start

### Prerequisites
- Node.js (v20+ LTS)
- npm (v10+)
- Docker and Docker Compose
- Flutter SDK (v3.22+, for mobile development)

### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```
PostgreSQL runs on `127.0.0.1:5433` (database: `hired`, user: `hired`).

### 2. Run the Backend API
```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run seed:company-vehicles
npm run dev
```
The API starts on `http://localhost:3000`. Test liveness at `http://localhost:3000/health`.

### 3. Run the Web Portals
```bash
# In terminal 2: Admin Operations Panel
cd admin-panel
npm install
npm run dev
# Runs on http://localhost:5173

# In terminal 3: B2B Corporate Partner Portal
cd b2b-portal
npm install
npm run dev
# Runs on http://localhost:5174
```

### 4. Run the Driver Mobile App
```bash
cd driver_app
flutter pub get
flutter run
```

---

## 3. Automated Testing

```bash
# Run all 118 backend test suites (2,390 tests)
cd backend
npm test -- --run

# Run Admin Panel tests
cd ../admin-panel
npm test

# Run Driver Mobile App tests
cd ../driver_app
flutter test
```

---

## 4. Documentation Index

Detailed documentation is available in the [`docs/`](./docs/) directory:

- 🛠️ [**Developer Guide**](./docs/developer-guide.md) — Local development setup, environment variables, and module mounting.
- 🗄️ [**Database Migration Guide**](./docs/developer-migration-notes.md) — Prisma schema change rules and zero-downtime guidelines.
- 🌱 [**Development Seed Guide**](./docs/development-seed.md) — Seed accounts, test credentials, and scenario descriptions.
- 🧪 [**Testing Strategy**](./docs/testing/testing-strategy.md) — Automated testing architecture, Vitest suites, and security verification.
- 📘 [**Operational User Guide**](./docs/user-guides/user-guidance-and-handover-manual.md) — Action playbooks for Dispatchers, Fleet Managers, and Drivers.
- 🔄 [**Operational Workflows**](./docs/workflows/operational-workflows.md) — End-to-end workflows from order intake to trip close and invoicing.
- 👥 [**Team Operating System**](./docs/workflows/CODE_CREW_OPERATING_SYSTEM.md) — Code Crew sprint cadence, surface ownership, and quality gates.
- 💬 [**Slack Guidelines**](./docs/workflows/SLACK_COMMUNICATION_GUIDELINES.md) — Channel directory, work log templates, and communication standards.
- 📡 [**API & OpenAPI Reference**](./docs/api/README.md) — OpenAPI 3.0 specification and offline interactive Swagger UI.
