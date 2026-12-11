-- Make with Makey community events: anyone may request one, an organizer approves it,
-- and only approved, upcoming events are listed publicly. Contact columns never leave
-- the admin routes. Length caps match EVENT_MAX in shared/mwm/events.ts.
CREATE TABLE mwm_events (
  id TEXT PRIMARY KEY,
  org_name TEXT NOT NULL CHECK (length(org_name) BETWEEN 1 AND 120),
  org_description TEXT NOT NULL CHECK (length(org_description) BETWEEN 1 AND 1000),
  org_website TEXT CHECK (org_website IS NULL OR length(org_website) <= 500),
  contact_name TEXT NOT NULL CHECK (length(contact_name) BETWEEN 1 AND 120),
  contact_email TEXT NOT NULL CHECK (length(contact_email) BETWEEN 3 AND 254),
  contact_phone TEXT NOT NULL CHECK (length(contact_phone) BETWEEN 10 AND 16),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 2000),
  event_type TEXT NOT NULL CHECK (event_type IN ('build_day', 'workshop', 'meetup', 'talk', 'other')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
  expected_attendees INTEGER NOT NULL CHECK (expected_attendees BETWEEN 1 AND 10000),
  venue_name TEXT NOT NULL CHECK (length(venue_name) BETWEEN 1 AND 200),
  address TEXT NOT NULL CHECK (length(address) BETWEEN 1 AND 500),
  district TEXT NOT NULL,
  maps_url TEXT CHECK (maps_url IS NULL OR length(maps_url) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  decision_note TEXT CHECK (decision_note IS NULL OR length(decision_note) <= 1000),
  decided_by TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Public list: approved and not yet over, soonest first.
CREATE INDEX mwm_events_status_start ON mwm_events (status, starts_at);
-- Admin queue: newest first per status.
CREATE INDEX mwm_events_status_created ON mwm_events (status, created_at);
