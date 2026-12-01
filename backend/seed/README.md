# Development Seed Reference

This folder contains development-only database seed scripts. Every available script rejects execution unless `NODE_ENV=development`.

## Run the standard demo seed

From `backend/`, after migrations have been applied:

```bash
npm run prisma:seed
```

The seed creates records only when their fixed identifiers do not already exist. Re-running it is safe for the seeded records: it does not delete existing data or change existing account passwords.

## Demo credentials

These credentials are for local/development data only. Never use them for production or publish shared-environment credentials in this file.

| Account type | Login | Password source | Seeded state / purpose |
| --- | --- | --- | --- |
| Driver 1 | `drv-0001@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Active; ongoing trip (start odometer `12500`); close-trip OTP `123456` |
| Driver 2 | `drv-0002@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Active; assigned trip |
| Driver 3 | `drv-0003@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Active; completed trip, wallet, expense, and resolved concern |
| Driver 4 | `drv-0004@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Active; no trips |
| Driver 5 | `drv-0005@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Pending onboarding; document checklist |
| Driver 6 | `drv-0006@seed.hired.local` | `SEED_DRIVER_PASSWORD`, otherwise `DummySeed@2026` | Suspended; login should be refused |
| Super admin | `admin@seed.hired.local` | `SEED_ADMIN_PASSWORD`, otherwise `DummySeed@2026` | `SUPER_ADMIN` role |
| Operations admin | `operations.admin@seed.hired.local` | `SEED_ADMIN_PASSWORD`, otherwise `DummySeed@2026` | `ADMIN` role |
| Company | `venkiteshns2001@gmail.com` | `SEED_COMPANY_PASSWORD`, otherwise `DummyCompany@2026` | Active B2B company |

For local password-recovery testing, the seeded driver phone numbers are `+919900000001` through `+919900000006`. In development, the password-recovery SMS OTP is `123456`. This is separate from the trip-close OTP.

Set custom local passwords before the first seed run if needed:

```env
NODE_ENV=development
SEED_DRIVER_PASSWORD=your-local-driver-password
SEED_ADMIN_PASSWORD=your-local-admin-password
SEED_COMPANY_PASSWORD=your-local-company-password
```

Set these values before the first seed run. Re-running the seed preserves passwords for accounts that already exist.

## Seeded scenarios

The standard seed adds:

- A company account and two admin accounts.
- Six drivers covering active, pending-onboarding, and suspended states.
- An ongoing trip for Driver 1, an assigned trip for Driver 2, and a closed trip for Driver 3.
- B2B orders in received, accepted-awaiting-assignment, and accepted-and-assigned states.
- Driver 3's fuel expense, credited wallet payout, and rejected concern.
- Driver 4's next-day unavailability and Driver 5's pending document records.

## Company vehicle seed

After the standard seed, add the sample fleet vehicles with:

```bash
npm run seed:company-vehicles
```

It requires the seeded company `venkiteshns2001@gmail.com` and inserts five vehicles without overwriting an existing registration number.

## Script inventory

| File | Package command | Purpose |
| --- | --- | --- |
| `seed.ts` | `npm run prisma:seed` | Main development demo data and accounts |
| `company-vehicles.ts` | `npm run seed:company-vehicles` | Five sample fleet vehicles for the seeded company |
| `assign-driver-ord-261023-0002.ts` | `npm run seed:assign-ord-261023-0002` | Creates or assigns an available driver to local order `ORD-261023-0002` |
| `seed-admin-drivers.ts` | `npm run seed:admin-drivers` | Adds admin driver-governance test fixtures |
| `seed-driver-completed-trips.ts` | `npm run seed:driver-completed-trips` | Adds 10 completed previous-month trips with payouts for driver `3b99de55-2c93-4207-bfc9-265a3b8e73fb` |

All commands use Node's TypeScript loader rather than `tsx`'s IPC mode, which also works in restricted terminals where `tsx` cannot create its local IPC socket.

## Safety notes

- Do not run these scripts against production.
- Treat the listed passwords as known, intentionally weak demo values.
- Shared-development credentials must be obtained through the team's approved private channel; do not add them to source control.
