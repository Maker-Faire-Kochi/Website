ALTER TABLE mwm_participants
  ADD COLUMN map_count_consent INTEGER NOT NULL DEFAULT 0 CHECK (map_count_consent IN (0, 1));
