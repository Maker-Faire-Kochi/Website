-- Interest form responses (D1 / SQLite), moved from Supabase's public.interest_responses.
-- Only the server touches this table: POST /api/interest inserts, the owner-checked
-- /api/admin/interest/* routes read and set status. Ids are kept from Supabase (uuid text).
-- Length caps match MAX_LEN in shared/interest/validate.ts (and the old
-- interest_responses_len_caps CHECK in supabase/migrations/20260924160000_single_owner.sql).
-- Arrays are JSON text, booleans 0/1/NULL, created_at ISO-8601 UTC text.

CREATE TABLE IF NOT EXISTS interest_responses (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  name TEXT NOT NULL CHECK (length(name) <= 120),
  email TEXT NOT NULL CHECK (length(email) <= 254 AND email LIKE '_%@_%._%'),
  phone TEXT CHECK (phone IS NULL OR length(phone) <= 32),
  location TEXT NOT NULL,
  self_describe TEXT NOT NULL,
  self_describe_other TEXT CHECK (self_describe_other IS NULL OR length(self_describe_other) <= 200),
  participation TEXT NOT NULL
    CHECK (json_valid(participation) AND json_type(participation) = 'array' AND json_array_length(participation) > 0),
  make_possible TEXT CHECK (make_possible IS NULL OR length(make_possible) <= 4000),
  contribute_text TEXT CHECK (contribute_text IS NULL OR length(contribute_text) <= 4000),
  has_project TEXT,
  project_description TEXT CHECK (project_description IS NULL OR length(project_description) <= 4000),
  project_categories TEXT
    CHECK (project_categories IS NULL OR (json_valid(project_categories) AND json_type(project_categories) = 'array')),
  volunteer_areas TEXT
    CHECK (volunteer_areas IS NULL OR (json_valid(volunteer_areas) AND json_type(volunteer_areas) = 'array')),
  volunteer_time TEXT,
  in_organization INTEGER CHECK (in_organization IS NULL OR in_organization IN (0, 1)),
  org_name TEXT CHECK (org_name IS NULL OR length(org_name) <= 200),
  org_collaborate TEXT,
  heard_from TEXT,
  heard_from_other TEXT CHECK (heard_from_other IS NULL OR length(heard_from_other) <= 200),
  anything_else TEXT CHECK (anything_else IS NULL OR length(anything_else) <= 4000),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'reviewed', 'contacted', 'archived'))
);

CREATE INDEX IF NOT EXISTS interest_responses_created_at_idx ON interest_responses (created_at DESC);
CREATE INDEX IF NOT EXISTS interest_responses_status_idx ON interest_responses (status);

-- Updates may change status and nothing else (Supabase's interest_responses_status_only).
-- SQLite has no row-to-json diff, so the columns are listed: a NEW COLUMN MUST BE ADDED HERE.
-- `IS NOT` is SQLite's NULL-safe "is distinct from".
CREATE TRIGGER IF NOT EXISTS interest_responses_status_only
BEFORE UPDATE ON interest_responses
FOR EACH ROW
WHEN NEW.id IS NOT OLD.id
  OR NEW.created_at IS NOT OLD.created_at
  OR NEW.name IS NOT OLD.name
  OR NEW.email IS NOT OLD.email
  OR NEW.phone IS NOT OLD.phone
  OR NEW.location IS NOT OLD.location
  OR NEW.self_describe IS NOT OLD.self_describe
  OR NEW.self_describe_other IS NOT OLD.self_describe_other
  OR NEW.participation IS NOT OLD.participation
  OR NEW.make_possible IS NOT OLD.make_possible
  OR NEW.contribute_text IS NOT OLD.contribute_text
  OR NEW.has_project IS NOT OLD.has_project
  OR NEW.project_description IS NOT OLD.project_description
  OR NEW.project_categories IS NOT OLD.project_categories
  OR NEW.volunteer_areas IS NOT OLD.volunteer_areas
  OR NEW.volunteer_time IS NOT OLD.volunteer_time
  OR NEW.in_organization IS NOT OLD.in_organization
  OR NEW.org_name IS NOT OLD.org_name
  OR NEW.org_collaborate IS NOT OLD.org_collaborate
  OR NEW.heard_from IS NOT OLD.heard_from
  OR NEW.heard_from_other IS NOT OLD.heard_from_other
  OR NEW.anything_else IS NOT OLD.anything_else
BEGIN
  SELECT RAISE(ABORT, 'interest_responses: only status may be updated');
END;

-- The same rule for Make with Makey submissions (0001 only enforced it in the route).
CREATE TRIGGER IF NOT EXISTS mwm_submissions_status_only
BEFORE UPDATE ON mwm_submissions
FOR EACH ROW
WHEN NEW.id IS NOT OLD.id
  OR NEW.created_at IS NOT OLD.created_at
  OR NEW.email IS NOT OLD.email
  OR NEW.week IS NOT OLD.week
  OR NEW.project_name IS NOT OLD.project_name
  OR NEW.team IS NOT OLD.team
  OR NEW.city IS NOT OLD.city
  OR NEW.project_url IS NOT OLD.project_url
  OR NEW.demo_url IS NOT OLD.demo_url
  OR NEW.bom_cost_inr IS NOT OLD.bom_cost_inr
  OR NEW.proof_video_key IS NOT OLD.proof_video_key
  OR NEW.ai_disclosed IS NOT OLD.ai_disclosed
  OR NEW.consent_feature IS NOT OLD.consent_feature
  OR NEW.notes IS NOT OLD.notes
  OR NEW.on_time IS NOT OLD.on_time
BEGIN
  SELECT RAISE(ABORT, 'mwm_submissions: only status may be updated');
END;
