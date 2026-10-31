# Development Seed Guide

This guide covers the test fixtures and demo accounts populated by the database seed scripts for local development and staging environments.

---

## 1. Environment Configuration

The seed scripts use environment variables configured in `CodeCrew/backend/.env`. If password variables are omitted in local development, safe development fallback passwords are used:

```env
NODE_ENV=development
SEED_DRIVER_PASSWORD="choose-a-local-demo-password"    # Fallback: DummySeed@2026
SEED_ADMIN_PASSWORD="choose-a-local-admin-password"      # Fallback: DummyAdmin@2026
SEED_COMPANY_PASSWORD="choose-a-local-company-password"  # Fallback: DummyCompany@2026
```

> **Security Rule**: Never commit actual development or staging passwords to `.env.example`, git repositories, or pull request descriptions.

---

## 2. Seed Commands

Run all seed scripts from the `CodeCrew/backend` directory:

```bash
cd CodeCrew/backend

# Run the master database seed (applies all primary test accounts and orders)
npx prisma db seed

# Seed fleet vehicles for the B2B company account
npm run seed:company-vehicles

# Seed additional driver fixtures for the admin governance desk
npm run seed:admin-drivers
```

The master seed script is **idempotent**: it uses Prisma `upsert` queries keyed on unique fields (email, phone, company registration number). Running the seed multiple times will update existing demo rows without creating duplicate accounts or corrupting relations.

---

## 3. Seeded Accounts & Test Scenarios

### Commercial Driver Accounts

All test drivers use `SEED_DRIVER_PASSWORD` (or fallback `DummySeed@2026`). In local development (`NODE_ENV=development`), the SMS verification OTP for all accounts is static code `123456`.

| Account | Email | Phone | Scenario / Purpose |
| :--- | :--- | :--- | :--- |
| **Driver 1** | `driver1@seed.hired.local` | `+919900000001` | **Ongoing Trip**: Active driver currently fulfilling an in-transit trip. Use Drop OTP `123456` to test destination delivery closure. |
| **Driver 2** | `driver2@seed.hired.local` | `+919900000002` | **Assigned Trip**: Active driver with an assigned unstarted trip. Used to test start selfie capture and slide-to-start flow. |
| **Driver 3** | `driver3@seed.hired.local` | `+919900000003` | **Completed Trip & Wallet**: Active driver with historical completed trips, approved fuel expenses, and wallet balance. |
| **Driver 4** | `driver4@seed.hired.local` | `+919900000004` | **Empty State**: Active on-duty driver with zero trips. Used to verify empty dashboard and assignment inbox. |
| **Driver 5** | `driver5@seed.hired.local` | `+919900000005` | **Pending Onboarding**: Driver in `PENDING_REVIEW` status with uploaded documents awaiting admin KYC approval. |
| **Driver 6** | `driver6@seed.hired.local` | `+919900000006` | **Suspended Driver**: Account marked `is_suspended = true`. Used to test login block and error messages. |

---

### Operations & Super Admin Accounts

Admin accounts use `SEED_ADMIN_PASSWORD` (or fallback `DummyAdmin@2026`).

| Account | Email | Role | Scenario / Purpose |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@seed.hired.local` | `SUPER_ADMIN` | Full access across all Admin Panel desks, including Super Admin staff management and anti-lockout controls. |
| **Operations Admin** | `operations.admin@seed.hired.local` | `ADMIN` | Standard dispatcher role for order intake, driver assignment, KYC verification, and invoice drafting. |

> **Two-Person Invoicing Testing (Rule INV-4)**:  
> Log in as `operations.admin@seed.hired.local` to generate and draft a monthly corporate statement (`created_by_admin_id`). Then log out and log in as `admin@seed.hired.local` to independently verify and co-sign the statement.

---

### B2B Corporate Partner Account

The corporate partner account uses `SEED_COMPANY_PASSWORD` (or fallback `DummyCompany@2026`).

| Account | Email | Company Name | Purpose |
| :--- | :--- | :--- | :--- |
| **Corporate Partner** | `venkiteshns2001@gmail.com` | Apex Logistics Solutions Ltd | Self-service B2B portal access to book on-demand drivers, manage fleet vehicles, and track active deliveries. |

After seeding, run `npm run seed:company-vehicles` to populate the company's vehicle fleet:
- **Tata Ace Gold** (`KA-01-AB-1234`) — Category: `LMV-TR`
- **Eicher Pro 2049** (`KA-02-CD-5678`) — Category: `Medium Freight`
- **BharatBenz 1217C** (`KA-03-EF-9012`) — Category: `Heavy HGV`
- **Mahindra Bolero Maxi Truck** (`KA-04-GH-3456`) — Category: `LMV-TR`
- **Ashok Leyland Dost+** (`KA-05-IJ-7890`) — Category: `LMV-TR`

---

## 4. What Is NOT Seeded

The seed script intentionally does **not** populate:
- **Active Refresh Tokens**: Sessions must be created naturally by executing the login API to verify JWT rotation.
- **WebAuthn / FIDO2 Biometric Credentials**: Passkeys rely on browser cryptographic hardware and must be registered via the B2B portal UI.
- **Physical S3 Bucket Files**: Document URLs in seeds use mock S3 paths. Real uploads are tested via the presigned URL endpoints.
