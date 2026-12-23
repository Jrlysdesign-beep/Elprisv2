-- Existing spot rows retain the original behavior.
ALTER TABLE alarms ADD COLUMN mode TEXT NOT NULL DEFAULT 'spot' CHECK(mode IN ('spot','total','tomorrow'));
ALTER TABLE alarms ADD COLUMN supplier TEXT CHECK(supplier IN ('andel','ok','elforbundet'));
ALTER TABLE alarms ADD COLUMN quiet_start TEXT;
ALTER TABLE alarms ADD COLUMN quiet_end TEXT;
