-- Make with Makey (D1 / SQLite). Only the server touches these tables: the
-- public routes insert, the owner-checked admin routes read and set status.
-- Length caps match MAX_LEN in shared/mwm/validate.ts.

CREATE TABLE IF NOT EXISTS mwm_registrations (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  name TEXT NOT NULL CHECK (length(name) <= 120),
  email TEXT NOT NULL UNIQUE CHECK (length(email) <= 254),
  city TEXT NOT NULL CHECK (length(city) <= 200),
  team TEXT CHECK (team IS NULL OR length(team) <= 200),
  buildathon TEXT NOT NULL CHECK (buildathon IN ('kochi', 'calicut', 'online')),
  under18 INTEGER NOT NULL DEFAULT 0 CHECK (under18 IN (0, 1)),
  guardian_consent INTEGER NOT NULL DEFAULT 0 CHECK (guardian_consent IN (0, 1))
);

CREATE TABLE IF NOT EXISTS mwm_submissions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  email TEXT NOT NULL CHECK (length(email) <= 254),
  week INTEGER NOT NULL CHECK (week BETWEEN 0 AND 4),
  project_name TEXT NOT NULL CHECK (length(project_name) <= 200),
  team TEXT NOT NULL CHECK (length(team) <= 200),
  city TEXT NOT NULL CHECK (length(city) <= 200),
  project_url TEXT NOT NULL CHECK (length(project_url) <= 500),
  demo_url TEXT NOT NULL CHECK (length(demo_url) <= 500),
  bom_cost_inr INTEGER NOT NULL CHECK (bom_cost_inr BETWEEN 0 AND 10000000),
  proof_video_key TEXT CHECK (proof_video_key IS NULL OR length(proof_video_key) <= 200),
  ai_disclosed INTEGER NOT NULL CHECK (ai_disclosed IN (0, 1)),
  consent_feature INTEGER NOT NULL CHECK (consent_feature IN (0, 1)),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 2000),
  on_time INTEGER NOT NULL DEFAULT 0 CHECK (on_time IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'needs_changes', 'not_accepted'))
);

CREATE INDEX IF NOT EXISTS mwm_submissions_week_created ON mwm_submissions (week, created_at);
