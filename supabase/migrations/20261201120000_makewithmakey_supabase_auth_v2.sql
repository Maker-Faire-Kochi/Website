-- Make with Makey v2: Supabase Auth (Google + GitHub), Teams, Standardised Statuses, and Audit Logs.
-- Safe, repeatable migration; preserves existing tables and data.

-- 1. Participant profiles (linked 1:1 to auth.users.id)
ALTER TABLE public.sprint_participants
  ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS github_profile_url text,
  ADD COLUMN IF NOT EXISTS github_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS participation_status text NOT NULL DEFAULT 'active'
    CHECK (participation_status IN ('active', 'disqualified'));

-- Allow email-first (Google) sign-ins before GitHub linking completes
ALTER TABLE public.sprint_participants
  ALTER COLUMN github_id DROP NOT NULL,
  ALTER COLUMN github_username DROP NOT NULL;

-- 2. Teams
CREATE TABLE IF NOT EXISTS public.sprint_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_name text NOT NULL UNIQUE CHECK (char_length(team_name) BETWEEN 2 AND 60),
  team_type text NOT NULL CHECK (team_type IN ('solo', 'duo')),
  team_leader_id uuid NOT NULL REFERENCES public.sprint_participants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Team membership (enforces one active team per participant)
CREATE TABLE IF NOT EXISTS public.sprint_team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.sprint_teams(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL UNIQUE REFERENCES public.sprint_participants(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('leader', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sprint_team_members_team
  ON public.sprint_team_members (team_id);

-- 4. Challenges (add deadline & published columns if not present)
ALTER TABLE public.sprint_challenges
  ADD COLUMN IF NOT EXISTS deadline timestamptz NOT NULL DEFAULT '2027-01-20T23:59:59+05:30',
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 5. Entries: standardise statuses & add team_id / repository metadata
ALTER TABLE public.sprint_entries
  ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES public.sprint_teams(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS repository_owner text,
  ADD COLUMN IF NOT EXISTS repository_name text,
  ADD COLUMN IF NOT EXISTS reviewed_by text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

UPDATE public.sprint_entries SET status = 'pending_review' WHERE status = 'submitted';
UPDATE public.sprint_entries SET status = 'requires_action' WHERE status = 'needs_changes';

ALTER TABLE public.sprint_entries DROP CONSTRAINT IF EXISTS sprint_entries_status_check;
ALTER TABLE public.sprint_entries
  ADD CONSTRAINT sprint_entries_status_check
  CHECK (status IN ('pending_review', 'accepted', 'requires_action', 'rejected'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_sprint_entries_team_week
  ON public.sprint_entries (team_id, week)
  WHERE team_id IS NOT NULL;

-- 6. Review history
ALTER TABLE public.sprint_review_log
  ADD COLUMN IF NOT EXISTS previous_status text,
  ADD COLUMN IF NOT EXISTS new_status text;

ALTER TABLE public.sprint_review_log DROP CONSTRAINT IF EXISTS sprint_review_log_action_check;
ALTER TABLE public.sprint_review_log
  ADD CONSTRAINT sprint_review_log_action_check
  CHECK (action IN ('accepted', 'requires_action', 'rejected', 'spam_strike'));

-- 7. Stamps (add team_id)
ALTER TABLE public.sprint_stamps
  ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES public.sprint_teams(id) ON DELETE CASCADE;

-- 8. Enable RLS on new tables
ALTER TABLE public.sprint_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprint_team_members ENABLE ROW LEVEL SECURITY;

-- Participant self-service read/update policies (authenticated via Supabase Auth)
DROP POLICY IF EXISTS sprint_participants_self_select ON public.sprint_participants;
CREATE POLICY sprint_participants_self_select ON public.sprint_participants
  FOR SELECT TO authenticated
  USING (auth.uid() = auth_user_id);

DROP POLICY IF EXISTS sprint_teams_member_select ON public.sprint_teams;
CREATE POLICY sprint_teams_member_select ON public.sprint_teams
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sprint_team_members m
      JOIN public.sprint_participants p ON p.id = m.participant_id
      WHERE m.team_id = sprint_teams.id AND p.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS sprint_team_members_self_select ON public.sprint_team_members;
CREATE POLICY sprint_team_members_self_select ON public.sprint_team_members
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sprint_participants p
      WHERE p.id = sprint_team_members.participant_id AND p.auth_user_id = auth.uid()
    )
  );
