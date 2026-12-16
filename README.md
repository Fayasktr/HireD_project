# HireD — On-Demand Commercial Driver & Fleet Platform

**HireD** is a logistics platform that provides **trained commercial drivers on demand** for businesses and individual trips.

Instead of companies hiring full-time drivers for every vehicle movement—or managing driver payouts, distance checks, and billing over spreadsheets—HireD connects **Corporate Clients**, **Commercial Drivers**, and **Operations Teams** in one system.

---

## The Basic Idea

1. **B2B Corporate Clients** ([`b2b-portal/`](./b2b-portal/)) register their vehicles and request drivers for vehicle movements (deliveries, returns, vehicle swaps, or yard/service runs) against a pre-agreed price chart and revolving credit limit.
2. **Operations & Finance** ([`admin-panel/`](./admin-panel/)) triage incoming orders by region, assign verified drivers, review odometer-vs-GPS distance discrepancies, run maker-checker approvals, manage driver onboarding/HR, and generate monthly statements (plus manual B2C trips).
3. **Commercial Drivers** ([`driver_app/`](./driver_app/)) onboard with KYC documents, set daily availability, accept trips, capture required vehicle photos + odometer readings, close trips via customer OTP, and get paid per their driver type (salaried, commission, or outsourced).
4. **Backend API** ([`backend/`](./backend/)) powers all three apps as a modular monolith with role- and region-scoped access control, automated background jobs, and an auditable financial ledger.

---

## Monorepo Structure

| App | Directory | Stack | Purpose |
| :--- | :--- | :--- | :--- |
| **Backend API** | [`backend/`](./backend/) | Node.js, Express, TypeScript, Prisma, PostgreSQL | Modular monolith REST API (`35` feature modules) |
| **Admin Panel** | [`admin-panel/`](./admin-panel/) | React 19, Vite 8, TypeScript, Tailwind CSS v4, Zustand, TanStack Query | Internal ops, HR, accounts, and super-admin console |
| **B2B Portal** | [`b2b-portal/`](./b2b-portal/) | React 19, Vite 8, TypeScript, Tailwind CSS v4, TanStack Query | Corporate self-service portal for bookings, fleet, and statements |
| **Driver App** | [`driver_app/`](./driver_app/) | Flutter 3, Dart (Bloc + Riverpod) | Mobile app for driver KYC, live trips, odometer/photo capture, and wallet |

---

## Quick Start

### 1. Start PostgreSQL
Copy `.env.example` to `.env` (sets `POSTGRES_PASSWORD`) and start the local database on `127.0.0.1:5433`:
```bash
cp .env.example .env
docker compose up -d postgres
```

### 2. Start the Backend (`http://localhost:3000`)
```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```
Check health at `GET http://localhost:3000/health`.

### 3. Start the Web Portals & Mobile App
```bash
# Admin Panel (http://localhost:5173)
cd admin-panel && npm install && npm run dev

# B2B Portal (http://localhost:5174)
cd b2b-portal && npm install && npm run dev

# Driver Mobile App
cd driver_app && flutter pub get && flutter run
```

---

## Docs & Specs

- [`agent.md`](./agent.md) — Phase 2 Product Requirements Document (PRD)
- [`docs/README.md`](./docs/README.md) — Architecture, API (OpenAPI/Swagger), database schema, workflows, and testing guides
