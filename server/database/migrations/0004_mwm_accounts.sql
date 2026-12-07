-- Clerk accounts, entries and review history (D1 / SQLite).
-- Length caps match MAX_LEN in shared/mwm/validate.ts.

CREATE TABLE mwm_participants (
  id TEXT NOT NULL PRIMARY KEY,
  clerk_user_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE CHECK (length(email) BETWEEN 1 AND 254),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  handle TEXT NOT NULL UNIQUE CHECK (
    length(handle) BETWEEN 3 AND 40 AND handle NOT GLOB '*[^a-z0-9-]*' AND handle GLOB '[a-z0-9]*[a-z0-9]'
  ),
  passport_number TEXT NOT NULL UNIQUE CHECK (
    passport_number GLOB 'MWM-27-[A-Z0-9][A-Z0-9][A-Z0-9][A-Z0-9][A-Z0-9]'
  ),
  city TEXT NOT NULL CHECK (length(city) BETWEEN 1 AND 200),
  district TEXT NOT NULL CHECK (district IN (
    'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam', 'Idukki',
    'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod', 'Elsewhere'
  )),
  buildathon TEXT NOT NULL CHECK (buildathon IN ('kochi', 'calicut', 'online')),
  github_username TEXT CHECK (
    length(github_username) BETWEEN 1 AND 39 AND github_username NOT GLOB '*[^A-Za-z0-9-]*'
  ),
  under18 INTEGER NOT NULL CHECK (under18 IN (0, 1)),
  guardian_consent INTEGER NOT NULL CHECK (guardian_consent IN (0, 1) AND guardian_consent = under18),
  public_listing_consent INTEGER NOT NULL CHECK (public_listing_consent IN (0, 1)),
  feature_consent INTEGER NOT NULL CHECK (feature_consent IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE mwm_entries (
  id TEXT NOT NULL PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES mwm_participants(id),
  week INTEGER NOT NULL CHECK (typeof(week) = 'integer' AND week BETWEEN 0 AND 4),
  team_name TEXT NOT NULL CHECK (length(team_name) BETWEEN 1 AND 200),
  project_title TEXT NOT NULL CHECK (length(project_title) BETWEEN 3 AND 100),
  summary TEXT NOT NULL CHECK (length(summary) BETWEEN 20 AND 500),
  repo_url TEXT NOT NULL CHECK (length(repo_url) BETWEEN 1 AND 500),
  demo_url TEXT CHECK (length(demo_url) BETWEEN 1 AND 500),
  video_url TEXT CHECK (length(video_url) BETWEEN 1 AND 500),
  proof_video_key TEXT CHECK (length(proof_video_key) BETWEEN 1 AND 200),
  bom_cost_inr INTEGER NOT NULL CHECK (typeof(bom_cost_inr) = 'integer' AND bom_cost_inr BETWEEN 0 AND 10000000),
  ai_used INTEGER NOT NULL CHECK (ai_used IN (0, 1)),
  ai_disclosure TEXT CHECK (length(ai_disclosure) BETWEEN 1 AND 2000),
  feature_consent INTEGER NOT NULL CHECK (feature_consent IN (0, 1)),
  public_listing_consent INTEGER NOT NULL CHECK (public_listing_consent IN (0, 1)),
  checklist TEXT NOT NULL CHECK (json_valid(checklist) AND json_type(checklist) = 'array'),
  repo_checks TEXT CHECK (repo_checks IS NULL OR json_valid(repo_checks)),
  on_time INTEGER NOT NULL CHECK (on_time IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'accepted', 'requires_action', 'rejected')),
  reject_reason TEXT CHECK (reject_reason IN ('copied', 'spam', 'incomplete', 'other')),
  reviewer_note TEXT CHECK (length(reviewer_note) <= 2000),
  reviewed_by TEXT,
  reviewed_at TEXT,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (typeof(revision) = 'integer' AND revision >= 0),
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (id, week),
  CHECK (ai_used = (ai_disclosure IS NOT NULL)),
  CHECK ((status = 'rejected') = (reject_reason IS NOT NULL))
);

CREATE INDEX mwm_entries_status_submitted ON mwm_entries (status, submitted_at);
CREATE INDEX mwm_entries_week_status ON mwm_entries (week, status);

CREATE TABLE mwm_entry_members (
  entry_id TEXT NOT NULL,
  week INTEGER NOT NULL,
  participant_id TEXT NOT NULL REFERENCES mwm_participants(id),
  role TEXT NOT NULL CHECK (role IN ('lead', 'member')),
  state TEXT NOT NULL CHECK (state IN ('invited', 'confirmed', 'declined', 'revoked')),
  PRIMARY KEY (entry_id, participant_id),
  FOREIGN KEY (entry_id, week) REFERENCES mwm_entries(id, week)
);

CREATE UNIQUE INDEX mwm_entry_members_confirmed_week ON mwm_entry_members (week, participant_id) WHERE state = 'confirmed';
CREATE INDEX mwm_entry_members_participant ON mwm_entry_members (participant_id);

CREATE VIEW mwm_stamps AS
SELECT m.participant_id, e.week, e.id AS entry_id, e.reviewed_at AS stamped_at
FROM mwm_entry_members m JOIN mwm_entries e ON e.id = m.entry_id
WHERE m.state = 'confirmed' AND e.status = 'accepted';

CREATE TABLE mwm_findings (
  id TEXT NOT NULL PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES mwm_participants(id),
  entry_id TEXT NOT NULL REFERENCES mwm_entries(id),
  reason TEXT NOT NULL CHECK (reason IN ('copied', 'spam')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  superseded_at TEXT,
  superseded_by TEXT
);

CREATE INDEX mwm_findings_active ON mwm_findings (participant_id, entry_id) WHERE superseded_at IS NULL;

CREATE VIEW mwm_disqualified AS
SELECT participant_id FROM mwm_findings
WHERE superseded_at IS NULL
GROUP BY participant_id
HAVING count(DISTINCT entry_id) >= 2;

CREATE TABLE mwm_review_log (
  id TEXT NOT NULL PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES mwm_entries(id),
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reviewed_by TEXT,
  reject_reason TEXT,
  note TEXT CHECK (length(note) <= 2000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX mwm_review_log_entry_created ON mwm_review_log (entry_id, created_at);

CREATE TABLE mwm_upload_intents (
  key TEXT NOT NULL PRIMARY KEY CHECK (length(key) BETWEEN 1 AND 200),
  participant_id TEXT NOT NULL REFERENCES mwm_participants(id),
  week INTEGER NOT NULL CHECK (typeof(week) = 'integer' AND week BETWEEN 0 AND 4),
  entry_id TEXT,
  draft_id TEXT,
  content_type TEXT NOT NULL CHECK (content_type IN ('video/mp4', 'video/webm', 'video/quicktime')),
  size INTEGER NOT NULL CHECK (typeof(size) = 'integer' AND size BETWEEN 1 AND 524288000),
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  FOREIGN KEY (entry_id, week) REFERENCES mwm_entries(id, week),
  CHECK ((entry_id IS NULL) != (draft_id IS NULL))
);

CREATE INDEX mwm_upload_intents_expires ON mwm_upload_intents (expires_at);

CREATE TRIGGER mwm_entries_first_submission
BEFORE UPDATE ON mwm_entries
WHEN NEW.id IS NOT OLD.id
  OR NEW.lead_id IS NOT OLD.lead_id
  OR NEW.week IS NOT OLD.week
  OR NEW.on_time IS NOT OLD.on_time
  OR NEW.submitted_at IS NOT OLD.submitted_at
BEGIN
  SELECT RAISE(ABORT, 'First submission fields cannot change');
END;

CREATE TRIGGER mwm_entry_members_capacity_insert
BEFORE INSERT ON mwm_entry_members
WHEN NEW.state IN ('invited', 'confirmed') AND (
  SELECT count(*) FROM mwm_entry_members
  WHERE entry_id = NEW.entry_id AND state IN ('invited', 'confirmed')
) >= 4
BEGIN
  SELECT RAISE(ABORT, 'An entry can have at most four members');
END;

CREATE TRIGGER mwm_entry_members_capacity_update
BEFORE UPDATE ON mwm_entry_members
WHEN NEW.state IN ('invited', 'confirmed') AND (
  SELECT count(*) FROM mwm_entry_members
  WHERE entry_id = NEW.entry_id AND state IN ('invited', 'confirmed')
    AND (entry_id != OLD.entry_id OR participant_id != OLD.participant_id)
) >= 4
BEGIN
  SELECT RAISE(ABORT, 'An entry can have at most four members');
END;

CREATE TRIGGER mwm_entry_members_locked_insert
BEFORE INSERT ON mwm_entry_members
WHEN EXISTS (SELECT 1 FROM mwm_entries WHERE id = NEW.entry_id AND status = 'accepted')
BEGIN
  SELECT RAISE(ABORT, 'The accepted entry roster is locked');
END;

CREATE TRIGGER mwm_entry_members_locked_update
BEFORE UPDATE ON mwm_entry_members
WHEN EXISTS (SELECT 1 FROM mwm_entries WHERE id IN (OLD.entry_id, NEW.entry_id) AND status = 'accepted')
BEGIN
  SELECT RAISE(ABORT, 'The accepted entry roster is locked');
END;

CREATE TRIGGER mwm_entry_members_locked_delete
BEFORE DELETE ON mwm_entry_members
WHEN EXISTS (SELECT 1 FROM mwm_entries WHERE id = OLD.entry_id AND status = 'accepted')
BEGIN
  SELECT RAISE(ABORT, 'The accepted entry roster is locked');
END;

CREATE TRIGGER mwm_entries_review_log
AFTER UPDATE OF status ON mwm_entries
BEGIN
  INSERT INTO mwm_review_log (id, entry_id, previous_status, new_status, reviewed_by, reject_reason, note)
  VALUES (lower(hex(randomblob(16))), NEW.id, OLD.status, NEW.status, NEW.reviewed_by, NEW.reject_reason, NEW.reviewer_note);
END;

CREATE TRIGGER mwm_entries_findings
AFTER UPDATE OF status ON mwm_entries
WHEN NEW.status = 'rejected' AND NEW.reject_reason IN ('copied', 'spam') AND NEW.revision = OLD.revision + 1
BEGIN
  INSERT INTO mwm_findings (id, participant_id, entry_id, reason, created_by)
  SELECT lower(hex(randomblob(16))), participant_id, NEW.id, NEW.reject_reason, NEW.reviewed_by
  FROM mwm_entry_members WHERE entry_id = NEW.id AND state = 'confirmed';
END;

CREATE TRIGGER mwm_entries_consume_proof_insert
AFTER INSERT ON mwm_entries
WHEN NEW.proof_video_key IS NOT NULL
BEGIN
  UPDATE mwm_upload_intents SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE key = NEW.proof_video_key AND consumed_at IS NULL;
END;

CREATE TRIGGER mwm_entries_consume_proof_update
AFTER UPDATE OF proof_video_key ON mwm_entries
WHEN NEW.proof_video_key IS NOT NULL AND NEW.proof_video_key IS NOT OLD.proof_video_key
BEGIN
  UPDATE mwm_upload_intents SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE key = NEW.proof_video_key AND consumed_at IS NULL;
END;
