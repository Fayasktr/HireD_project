# Database Migration Guide (Prisma & PostgreSQL)

This guide outlines the standard workflow and rules for modifying the PostgreSQL database schema in HireD using Prisma ORM. Following these steps prevents migration conflicts, database lockouts, and deployment failures across the team.

---

## 1. Core Migration Rules

1. **Always rebase on `develop` before creating a new migration.**
2. **Never commit `schema.prisma` without its corresponding timestamped migration folder.**
3. **Never add a `NOT NULL` column to an existing table without a `@default(...)`.**
4. **Never edit an already merged migration SQL file.**
5. **Never use `prisma db push` on shared environments (staging, QA, or production). Use `prisma migrate deploy`.**

---

## 2. Standard Workflow for Schema Changes

When you need to add, modify, or remove database columns, models, or enums:

### Step 1: Update your local `develop` branch

```bash
git checkout develop
git pull origin develop
```

### Step 2: Rebase your feature branch on `develop`

```bash
git checkout feat/your-feature-name
git rebase develop
```

> **Why Rebase?** Rebasing places your branch on top of the latest merged migrations from teammates. This ensures your new migration receives a strictly newer timestamp, preventing order collisions during deployment.

### Step 3: Modify `schema.prisma`

Edit `CodeCrew/backend/prisma/schema.prisma` with your model or enum updates.

#### Critical Rule for New Columns
If you add a required column to a table that already contains data in development or staging, you **must** supply a default value:

```prisma
// CORRECT: Safe for existing rows
status     TripStatus @default(SUBMITTED)
updatedAt  DateTime   @default(now()) @updatedAt @map("updated_at")

// INCORRECT: Migration will fail if existing rows exist
status     TripStatus
updatedAt  DateTime   @updatedAt @map("updated_at")
```

#### Safe Enum Updates in PostgreSQL
When adding new values to an existing PostgreSQL `enum`, Prisma will generate `ALTER TYPE ... ADD VALUE '...'`. Note that PostgreSQL does not allow removing values from an enum in a single transaction. If deprecating an enum value, keep the old value in Prisma until all historical rows have been migrated.

### Step 4: Generate the Migration Locally

Make sure your local PostgreSQL container is running (`docker compose up -d postgres`), then navigate to the backend directory:

```bash
cd CodeCrew/backend
npx prisma migrate dev --name add_driver_wallet_ledger
```

This command will:
- Apply any unapplied migrations from teammates first.
- Create a new timestamped directory under `prisma/migrations/YYYYMMDDHHMMSS_add_driver_wallet_ledger/`.
- Generate the corresponding `migration.sql` file.
- Automatically regenerate the Prisma Client (`@prisma/client`).

### Step 5: Verify Types, Build, and Tests

```bash
# Verify Prisma client types
npm run prisma:generate

# Verify TypeScript compilation (must have 0 errors)
npm run build

# Verify test suite
npm test -- --run
```

### Step 6: Commit Schema and Migration Files Together

Always commit `schema.prisma` and the new migration folder in the same commit:

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat(database): add driver wallet ledger tables"
```

---

## 3. Pull Request & Deployment Pipeline

During CI/CD (`.github/workflows/deploy.yml`):
1. The pipeline runs `npx prisma migrate deploy` on the target EC2 instance.
2. `prisma migrate deploy` executes only pending migrations that have not yet been applied, tracked via the `_prisma_migrations` table.
3. If any migration fails or has been modified retroactively, the deployment halts immediately to prevent data corruption.

---

## 4. Troubleshooting Failed Migrations

If a migration fails during local development or on a deployment server:

### 1. Inspect the migration status
```bash
cd CodeCrew/backend
npx prisma migrate status
```
This command checks the database against local migration folders and reports which migration failed, is pending, or is out of sync.

### 2. Resolving a failed migration
If a migration partially executed and failed:
1. Review the failure in PostgreSQL logs or the `_prisma_migrations` table (`SELECT * FROM _prisma_migrations ORDER BY started_at DESC LIMIT 5;`).
2. If the migration was safely rolled back or can be re-run cleanly:
   ```bash
   npx prisma migrate resolve --rolled-back "20261024120000_failed_migration_name"
   ```
3. Fix the underlying SQL or Prisma schema issue.
4. Re-run `npx prisma migrate deploy` (on servers) or `npx prisma migrate dev` (locally).

### 3. Resetting a local development database
If your local development database has diverged or has unrecoverable test fixtures, you can cleanly reset it (development only):

```bash
# WARNING: This drops and recreates the local database, re-applying all migrations from scratch.
npx prisma migrate reset
```
This will automatically execute the seed script (`seed.ts`) upon completion.
