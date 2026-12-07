ALTER TABLE admin_users ADD COLUMN via_bootstrap INTEGER NOT NULL DEFAULT 0 CHECK (via_bootstrap IN (0, 1));
UPDATE admin_users SET via_bootstrap = 1 WHERE decided_by = 'bootstrap';
