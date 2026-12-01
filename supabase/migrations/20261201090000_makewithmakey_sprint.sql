-- Make with Makey: isolated sprint tables, constraints, indexes, and RLS.
-- Local migration only; never applied to a remote database by automation.

CREATE TABLE IF NOT EXISTS public.sprint_challenges (
  week smallint PRIMARY KEY CHECK (week BETWEEN 0 AND 4),
  label text NOT NULL,
  codename text NOT NULL,
  release_at timestamptz NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  problem text NOT NULL,
  must_haves jsonb NOT NULL DEFAULT '[]'::jsonb,
  stretch_goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  starting_points jsonb NOT NULL DEFAULT '[]'::jsonb,
  where_it_can_go jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sprint_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  github_id text NOT NULL UNIQUE,
  github_username text NOT NULL UNIQUE,
  handle text NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  passport_number text NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 160),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  district text NOT NULL CHECK (district IN (
    'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha',
    'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad',
    'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod', 'Elsewhere'
  )),
  team_type text NOT NULL CHECK (team_type IN ('solo', 'duo')),
  team_name text CHECK (team_name IS NULL OR char_length(team_name) BETWEEN 2 AND 60),
  partner_github_username text,
  build_athon_pref text NOT NULL CHECK (build_athon_pref IN ('kochi', 'calicut', 'online')),
  public_listing_consent boolean NOT NULL DEFAULT false,
  feature_consent boolean NOT NULL DEFAULT false,
  privacy_acknowledged_at timestamptz NOT NULL DEFAULT now(),
  disqualified boolean NOT NULL DEFAULT false,
  spam_strikes smallint NOT NULL DEFAULT 0 CHECK (spam_strikes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sprint_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week smallint NOT NULL CHECK (week BETWEEN 0 AND 4),
  lead_participant_id uuid NOT NULL REFERENCES public.sprint_participants(id) ON DELETE CASCADE,
  team_key text NOT NULL,
  project_title text NOT NULL CHECK (char_length(project_title) BETWEEN 3 AND 100),
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 20 AND 500),
  repo_url text NOT NULL CHECK (repo_url ~ '^https://github\.com/[a-zA-Z0-9-]+/[a-zA-Z0-9._-]+$'),
  live_demo_url text,
  video_url text NOT NULL,
  bom_cost_inr numeric(12, 2) NOT NULL CHECK (bom_cost_inr >= 0 AND bom_cost_inr <= 10000000),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'accepted', 'needs_changes')),
  feature_consent boolean NOT NULL DEFAULT false,
  public_listing_consent boolean NOT NULL DEFAULT false,
  checklist_confirmed jsonb NOT NULL DEFAULT '[]'::jsonb,
  repo_checks jsonb,
  ai_used boolean NOT NULL DEFAULT false,
  ai_disclosure text,
  reviewer_note text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  UNIQUE (week, team_key)
);

CREATE TABLE IF NOT EXISTS public.sprint_entry_members (
  entry_id uuid NOT NULL REFERENCES public.sprint_entries(id) ON DELETE CASCADE,
  week smallint NOT NULL CHECK (week BETWEEN 0 AND 4),
  participant_id uuid REFERENCES public.sprint_participants(id) ON DELETE SET NULL,
  github_username text NOT NULL,
  role text NOT NULL CHECK (role IN ('lead', 'partner')),
  PRIMARY KEY (entry_id, github_username),
  UNIQUE (week, github_username)
);

CREATE TABLE IF NOT EXISTS public.sprint_stamps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.sprint_participants(id) ON DELETE CASCADE,
  week smallint NOT NULL CHECK (week BETWEEN 0 AND 4),
  entry_id uuid NOT NULL REFERENCES public.sprint_entries(id) ON DELETE CASCADE,
  stamped_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (participant_id, week)
);

CREATE TABLE IF NOT EXISTS public.sprint_reviewers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  github_username text NOT NULL UNIQUE,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sprint_review_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.sprint_entries(id) ON DELETE CASCADE,
  reviewer_github_username text NOT NULL,
  action text NOT NULL CHECK (action IN ('accepted', 'needs_changes', 'spam_strike')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sprint_entries_status_submitted
  ON public.sprint_entries (status, submitted_at ASC);

CREATE INDEX IF NOT EXISTS idx_sprint_entries_week_status
  ON public.sprint_entries (week, status);

CREATE INDEX IF NOT EXISTS idx_sprint_entries_lead
  ON public.sprint_entries (lead_participant_id);

CREATE INDEX IF NOT EXISTS idx_sprint_stamps_participant
  ON public.sprint_stamps (participant_id);

CREATE INDEX IF NOT EXISTS idx_sprint_review_log_entry
  ON public.sprint_review_log (entry_id, created_at DESC);

-- Enable Row Level Security on every new table (server uses service_role; no anon access)
ALTER TABLE public.sprint_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_entry_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_reviewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_review_log ENABLE ROW LEVEL SECURITY;

-- Challenge rows are readable by anon ONLY after release_at; all other tables are server-only.
CREATE POLICY sprint_challenges_public_unlocked ON public.sprint_challenges
  FOR SELECT
  TO anon, authenticated
  USING (release_at <= now());
