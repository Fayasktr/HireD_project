-- Preserve existing administrator IDs, passwords, sessions, and foreign-key
-- relationships while making the physical table name match its responsibility.
ALTER TABLE "users" RENAME TO "admins";
