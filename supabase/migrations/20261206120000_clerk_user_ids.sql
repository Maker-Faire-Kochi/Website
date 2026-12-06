-- Migrate user ID columns from Supabase Auth UUIDs to Clerk text user IDs (e.g. "user_...")

-- 1. admin_owner.user_id: uuid -> text
ALTER TABLE public.admin_owner
  ALTER COLUMN user_id TYPE text USING user_id::text;

-- 2. sprint_participants.auth_user_id: drop FK to auth.users(id) and uuid -> text
ALTER TABLE public.sprint_participants
  DROP CONSTRAINT IF EXISTS sprint_participants_auth_user_id_fkey;

ALTER TABLE public.sprint_participants
  ALTER COLUMN auth_user_id TYPE text USING auth_user_id::text;
