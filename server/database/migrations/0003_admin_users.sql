-- Who may use /admin. Anyone can create a Clerk account; signing in to /admin
-- adds a row here with organizer = 0 (GET /api/admin/session). Access to /admin
-- and every /api/admin/** route needs organizer = 1, set by the bootstrap owner
-- (NUXT_ADMIN_OWNER_EMAIL, always organizer = 1) on /admin/organizers or with
-- wrangler (server/database/README.md). The key is the Clerk user id, never the email.

CREATE TABLE IF NOT EXISTS admin_users (
  clerk_user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  organizer INTEGER NOT NULL DEFAULT 0 CHECK (organizer IN (0, 1)),
  requested_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  decided_at TEXT,
  decided_by TEXT
);

CREATE INDEX IF NOT EXISTS admin_users_email ON admin_users (email);
