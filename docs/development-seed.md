# Development Seed Guide

This guide explains the demo data created for local development and the shared development URL.

## Passwords and security

Passwords are intentionally **not** stored in Git or in the seed source code.

| Environment | Where the password comes from |
| --- | --- |
| Your local database | Set your own values in `backend/.env`. |
| Shared development URL | Ask the team lead for the shared development credentials through the approved private channel. |

Every local developer needs these values in `backend/.env`:

```env
NODE_ENV=development
SEED_DRIVER_PASSWORD=choose-a-local-demo-password
SEED_ADMIN_PASSWORD=choose-a-local-admin-password
```

The EC2 `backend/.env` must have the same variable names, with the team-approved shared passwords. Never add actual passwords to `.env.example`, source code, pull requests, or chat messages.

## Local developer flow

After pulling the branch, run:

```bash
cd backend
npm install
npm run prisma:migrate
npx prisma db seed
```

This changes only your local database. It does not change EC2 or the shared development URL.

## Shared development flow

When a PR is merged into `develop`:

```text
GitHub verifies tests and builds
→ deploys to EC2
→ runs Prisma migrations
→ runs the master development seed
→ restarts the backend
```

The seed runs only for deployments from `develop`, and uses fixed identifiers and create-only upserts. A repeat deployment does not create duplicate demo records or reset a developer's completed demo trip.

## Demo accounts

All driver accounts use the value of `SEED_DRIVER_PASSWORD`.

| Account | Email | Scenario |
| --- | --- | --- |
| Driver 1 | `driver1@seed.hired.local` | Active driver with an ongoing trip. Use OTP `123456` for the close-trip flow. |
| Driver 2 | `driver2@seed.hired.local` | Active driver with an assigned trip, for start-trip testing. |
| Driver 3 | `driver3@seed.hired.local` | Active driver with completed trip history, fuel expense, wallet credit, and a resolved concern. |
| Driver 4 | `driver4@seed.hired.local` | Active driver with no trips, for empty-state testing. |
| Driver 5 | `driver5@seed.hired.local` | Pending onboarding driver with document checklist entries. |
| Driver 6 | `driver6@seed.hired.local` | Suspended driver; login should be blocked. |

Admin users use `SEED_ADMIN_PASSWORD`.

| Account | Email | Scenario |
| --- | --- | --- |
| Super admin | `admin@seed.hired.local` | Full Admin Panel access. |
| Admin | `operations.admin@seed.hired.local` | Normal Admin account. It uses the existing `DISPATCHER` database role because the schema does not yet have a literal `ADMIN` role. |

## Company seed status

The current deployed migration history does not create a `companies` table. The master seed therefore uses `Seed Active Logistics` only as the company label on demo trips; it does not create company-login accounts.

Company account seed data can be added after the project includes and deploys a Prisma migration that creates the Company tables.

## Manual-only seed utilities

These are for a developer's local database only. Do not run them on EC2.

| Command | Purpose |
| --- | --- |
| `npm run seed:trips` | Adds extra assigned and ongoing demo trips. |
| `npm run seed:wallet:local` | Deletes and recreates Driver 1 demo data for a fresh wallet/history dashboard. |

## What the master seed does not create

Refresh tokens, password-reset tokens, passkeys, and real object-storage uploads are not seeded. Test those through the actual application/API flow because they are security- or storage-dependent runtime data.
