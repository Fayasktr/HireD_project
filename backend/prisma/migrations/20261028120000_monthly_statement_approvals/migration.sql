ALTER TABLE statements ALTER COLUMN creator_admin_id DROP NOT NULL;
ALTER TABLE statements ADD COLUMN first_approver_admin_id UUID REFERENCES admins(user_id) ON DELETE RESTRICT,
 ADD COLUMN total_expenses DECIMAL(12,2) NOT NULL DEFAULT 0;
-- The old workflow did not record the sign-off actor. Unpublished statements
-- must be reviewed again rather than attributing approval to the creator.
UPDATE statements SET status = 'DRAFT', first_verified_at = NULL,
 verifier_admin_id = NULL, second_verified_at = NULL, published_at = NULL
 WHERE status IN ('PENDING_VERIFICATION', 'VERIFIED');
ALTER TABLE statement_line_items ADD COLUMN expenses JSONB NOT NULL DEFAULT '[]',
 ADD COLUMN expense_amount DECIMAL(12,2) NOT NULL DEFAULT 0;
