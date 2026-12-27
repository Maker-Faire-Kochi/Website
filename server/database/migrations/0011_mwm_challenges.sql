-- The sprint schedule, edited at /admin/challenges: five weeks (name, drop time, brief, build day) and the deadline.
-- THIS REPOSITORY IS PUBLIC. Only weeks that had already opened are seeded here. Never put an unopened week's name,
-- date or brief in a migration: Weeks 2-4 start as "To be revealed", with no date, and are filled in on the admin
-- page or from the git-ignored server/database/private/. A NULL opens_at means sealed.
-- Weeks stay 0-4 (stamps, rewards and mwm_entries depend on them). Instants are UTC, always 24 characters, so they
-- compare as text. Caps match CHALLENGE_MAX in shared/mwm/challenge.ts.
CREATE TABLE mwm_challenges (
  week INTEGER PRIMARY KEY CHECK (typeof(week) = 'integer' AND week BETWEEN 0 AND 4),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  short TEXT NOT NULL CHECK (length(short) BETWEEN 1 AND 30),
  opens_at TEXT UNIQUE CHECK (opens_at IS strftime('%Y-%m-%dT%H:%M:%fZ', opens_at)),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 1000),
  must_have TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(must_have) AND length(must_have) <= 12000),
  stretch TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(stretch) AND length(stretch) <= 12000),
  starting_points TEXT NOT NULL DEFAULT '' CHECK (length(starting_points) <= 1000),
  why_here TEXT NOT NULL DEFAULT '' CHECK (length(why_here) <= 1000),
  build_date TEXT CHECK (build_date IS strftime('%Y-%m-%d', build_date)),
  build_event TEXT NOT NULL DEFAULT '' CHECK (length(build_event) <= 80),
  build_what TEXT NOT NULL DEFAULT '' CHECK (length(build_what) <= 300),
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT,
  updated_by TEXT
);

CREATE TABLE mwm_sprint (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  final_deadline TEXT NOT NULL CHECK (final_deadline IS strftime('%Y-%m-%dT%H:%M:%fZ', final_deadline)),
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT,
  updated_by TEXT
);

INSERT INTO mwm_sprint (id, final_deadline) VALUES (1, '2027-01-20T18:30:00.000Z');

INSERT INTO mwm_challenges
  (week, title, short, opens_at, summary, must_have, stretch, starting_points, why_here, build_date, build_event, build_what)
VALUES
  (0, 'Hello Maker', 'Warm-up', '2026-12-13T18:30:00.000Z',
    'A one-hour task at the kick-off build-a-thon, also open online. Build something tiny, such as a blinking LED or a single sensor reading, document it with the template and submit it.',
    '["Something tiny that works: a blinking LED, one sensor reading, a button that does a thing.","Documented with the template and submitted through the same flow as the real challenges."]',
    '[]',
    'Any board you have. The kick-off covers ESP32 and sensors, open-source contributions, how to document a build, and how to get started with hardware and makerspaces.',
    'Everyone learns the submission flow before the real challenges start. Submitting the warm-up stamps your passport. Each accepted challenge build then earns the next reward: a sticker, a button badge, a PCB badge and the Finisher T-shirt.',
    '2026-12-14', 'Kick-off and Week 0', 'Hello Maker warm-up, ESP32 and sensor basics, 3D printing, open-source contributions, project documentation and an introduction to makerspaces'),
  (1, 'Capture the conversation', 'Conversations', '2026-12-20T18:30:00.000Z',
    'Talks, meetups and late-night discussions happen around us every day, and almost none of it is recorded. Build a cheap, easy way to capture a discussion and turn it into something people can read later.',
    '["Records a real discussion of 2 minutes or more with several speakers and produces a readable record (transcript or timestamped summary).","A finished, usable tool: a packaged device or an app someone else can install, not a loose script.","An organiser who is not technical can set it up in under 5 minutes.","Everyone being recorded can see it is on and has agreed to it."]',
    '["Speaker labels","Works offline","Handles Malayalam and Manglish","A visible \"recording\" light for consent","Publishes notes automatically"]',
    'Hardware or software-only entries both count: an ESP32 with an I2S microphone, a Raspberry Pi running Whisper, or a phone or laptop app.',
    'Off-the-shelf tools still struggle with mixed Malayalam and English speech. This is a real local problem, not a toy one.',
    '2026-12-26', 'Capture the conversation', 'Week 1 build day, with mentors on hand');

INSERT INTO mwm_challenges (week, title, short) VALUES
  (2, 'To be revealed', 'To be revealed'), (3, 'To be revealed', 'To be revealed'), (4, 'To be revealed', 'To be revealed');
