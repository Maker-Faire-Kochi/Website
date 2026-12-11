-- Passport photos (private R2). Visible only to the participant and organizers, never in public DTOs.
-- The key always sits under mwm/photos/<participant id>/; no trigger on mwm_participants lists columns.
ALTER TABLE mwm_participants
  ADD COLUMN photo_key TEXT CHECK (photo_key IS NULL OR (length(photo_key) <= 200 AND photo_key GLOB 'mwm/photos/*'));
ALTER TABLE mwm_participants
  ADD COLUMN photo_updated_at TEXT;
