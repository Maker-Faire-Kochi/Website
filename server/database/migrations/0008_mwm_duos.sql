DROP TRIGGER mwm_entry_members_capacity_insert;
DROP TRIGGER mwm_entry_members_capacity_update;

CREATE TRIGGER mwm_entry_members_capacity_insert
BEFORE INSERT ON mwm_entry_members
WHEN NEW.state IN ('invited', 'confirmed') AND (
  SELECT count(*) FROM mwm_entry_members
  WHERE entry_id = NEW.entry_id AND state IN ('invited', 'confirmed')
) >= 2
BEGIN
  SELECT RAISE(ABORT, 'An entry can have at most two members');
END;

-- Preserve existing rosters. An active member changing state inside the same
-- entry does not take a new place, but reactivating a revoked/declined invite does.
CREATE TRIGGER mwm_entry_members_capacity_update
BEFORE UPDATE ON mwm_entry_members
WHEN NEW.state IN ('invited', 'confirmed')
  AND (OLD.state NOT IN ('invited', 'confirmed') OR NEW.entry_id != OLD.entry_id)
  AND (
    SELECT count(*) FROM mwm_entry_members
    WHERE entry_id = NEW.entry_id AND state IN ('invited', 'confirmed')
  ) >= 2
BEGIN
  SELECT RAISE(ABORT, 'An entry can have at most two members');
END;
