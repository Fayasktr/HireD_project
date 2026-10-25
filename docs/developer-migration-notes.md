# Prisma Database Migration Developer Note

This note outlines the required workflow and rules for changing the PostgreSQL database schema in **CodeCrew**. Following these steps prevents migration collisions and deployment failures.

---

## 1. Quick Golden Rules

1. **Always rebase on `develop` before creating a migration.**
2. **Never commit `schema.prisma` without its generated migration folder.**
3. **Never add a `NOT NULL` column to an existing table without a `@default(...)`.**
4. **Never delete the `prisma/migrations` folder to fix an issue.**

---

## 2. Standard Workflow for Schema Changes

When you need to modify the database:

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
> **Why?** Rebase places your work on top of everyone else's latest merged migrations. This ensures Prisma assigns your migration a newer timestamp and prevents duplicate conflicts.

### Step 3: Modify `schema.prisma`
Edit `backend/prisma/schema.prisma` with your model or enum changes.

**Important Rule for New Columns:**
If adding a required column to a table that might already have rows in development or staging, always give it a default value:
```prisma
// GOOD:
status     TripStatus @default(SUBMITTED)
updatedAt  DateTime   @default(now()) @updatedAt @map("updated_at")

// BAD (will crash if table has rows):
status     TripStatus
updatedAt  DateTime   @updatedAt @map("updated_at")
```

### Step 4: Generate the migration locally
Make sure your local Postgres container is running, then:
```bash
cd backend
npx prisma migrate dev --name describe_your_change
```

This will:
- Apply any unapplied migrations from your teammates first.
- Create a new timestamped folder under `backend/prisma/migrations/`.
- Regenerate the Prisma Client.

### Step 5: Verify build and types
```bash
npm run prisma:generate
npm run lint
npm run build
```

### Step 6: Commit schema and migration together
Always stage both files in the same commit:
```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(database): add driver settlement tables"
```

---

## 3. Pull Request & Merging Rule

Before opening or merging your PR:
- If `develop` has received new commits since you started, run `git pull --rebase origin develop` again.
- Run `npm run prisma:generate && npm run build` to ensure type safety.
- Never use `git merge develop` into your feature branch for schema changes—prefer `git rebase develop` so migrations remain strictly sequential.

---

## 4. What NOT to Do

- **DO NOT** use `prisma db push` on shared or EC2 environments. Use `npx prisma migrate deploy`.
- **DO NOT** delete, rename, or squash existing migration folders in `backend/prisma/migrations/`.
- **DO NOT** edit an already merged `migration.sql` file unless doing an approved recovery.
- **DO NOT** run `rm -rf migrations` on EC2 or local when encountering an error.

---

## 5. Troubleshooting Failed Migrations

If a migration fails during CI or deployment:

1. **Check status without making changes:**
   ```bash
   cd backend
   npx prisma migrate status
   ```
2. **Inspect the failed migration record:**
   Prisma records failed migrations in the `_prisma_migrations` table.
3. **If the migration failed due to a duplicate or safe rollback:**
   ```bash
   npx prisma migrate resolve --rolled-back "<migration_folder_name>"
   ```
4. Fix the root cause in SQL/Prisma, verify locally, and deploy.
