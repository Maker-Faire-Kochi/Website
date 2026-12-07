ALTER TABLE mwm_participants
  ADD COLUMN designation TEXT NOT NULL DEFAULT 'other'
    CHECK (designation IN ('student', 'professional', 'educator', 'hobbyist', 'other'));
ALTER TABLE mwm_participants
  ADD COLUMN designation_other TEXT CHECK (length(designation_other) <= 80);
ALTER TABLE mwm_participants
  ADD COLUMN organisation TEXT CHECK (length(organisation) <= 120);
ALTER TABLE mwm_participants
  ADD COLUMN phone TEXT CHECK (length(phone) <= 20);

ALTER TABLE mwm_entries
  ADD COLUMN build_type TEXT CHECK (build_type IN ('software', 'hardware', 'both'));
