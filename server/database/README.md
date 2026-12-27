# Cloudflare D1 + R2

D1 holds the legacy Make with Makey tables (`0001`), the interest form's `interest_responses`
(`0002`, moved from Supabase), Clerk organizer access in `admin_users` (`0003`), and
Make with Makey accounts and review data (`0004`). Migration `0005` records which organizer grants
came from bootstrap ownership. Migration `0006` adds a separate map count consent.
Apply `0007` before deploying the profile and build-type changes. Migration `0009` adds
`mwm_events` (community event requests). Migration `0010` adds private passport photo columns
(`photo_key`, `photo_updated_at`) to `mwm_participants`. Migration `0011` adds the sprint schedule
(`mwm_challenges`, `mwm_sprint`): apply it before deploying the code that reads it. Migrations live in `migrations/`.

## D1 setup (once, on the Maker Faire Cloudflare account)

```bash
npx wrangler login                                  # the Maker Faire account
npx wrangler d1 create makerfaire-kochi             # copy the database_id into wrangler.jsonc
npx wrangler d1 migrations apply makerfaire-kochi --remote
```

Local dev: `npm run dev` runs Nitro's cloudflare-dev preset, which gives the `DB` binding a local
D1 under `.wrangler/state`. Create its tables with
`npx wrangler d1 migrations apply makerfaire-kochi --local`. `node .output/server/index.mjs`
has no D1, so the Make with Makey and interest forms answer 500 there.

## Sprint schedule (`mwm_challenges`, `mwm_sprint`)

Organizers edit the five weeks and the final deadline at **/admin/challenges**. A week is private until its reveal
time (`opens_at`, UTC; NULL = not scheduled). This repository is public, so migration `0011` seeds only the weeks that
had already opened; the others start as "To be revealed". Fill them on the admin page, or once from the git-ignored
`private/mwm_briefs.sql`, which only touches rows nobody has edited (`revision = 0`):

```bash
npx wrangler d1 migrations apply makerfaire-kochi --remote
npx wrangler d1 execute makerfaire-kochi --remote --file server/database/private/mwm_briefs.sql
```

Use `--local` for `npm run dev`. Never commit an unopened week's name, date or brief.

## Make with Makey accounts

- `mwm_participants` stores Clerk-backed registrations, passport identifiers, and consent.
  Registering again with the same Clerk user returns the existing row and sends no additional welcome email.
  Migration `0007` adds designation, other designation, organisation and an optional WhatsApp phone.
  A designation of `other` with no description flags existing rows for one-time profile completion.
- `mwm_entries` stores builds and their review state. An entry's revision changes on a resubmission,
  roster change, invitation response, or decision. Its initial submission time and on-time flag are fixed.
  Migration `0007` leaves older builds with a NULL build type. Creates and content edits require a
  build type and a GitHub repository URL. Challenge entries also require a working demo video URL. Hardware checklist decisions are stored as objects in
  the existing checklist JSON. Roster-only updates work on unclassified entries.
- `mwm_entry_members` stores each entry's roster. A partial unique index limits each participant to
  one confirmed team per week. Migration `0008` caps new confirmed and invited places at two.
  Pre-existing rosters and invitations are preserved. Accepted rosters are locked.
- `mwm_upload_intents` stores expiring authorization for one draft or entry. SQLite consumes the intent
  when a guarded write attaches the proof.
- `mwm_review_log` records status writes. Reviews for copied or spam entries create `mwm_findings`
  for confirmed members. `mwm_disqualified` checks for active findings from two distinct entries.
  `mwm_stamps` derives accepted weeks from confirmed membership.

| Participant API | Purpose |
| --- | --- |
| `GET /api/mwm/me` | Clerk prefill, registration, full entries for confirmed members, pending invitation summaries, rewards and the owner passport |
| `POST /api/mwm/register` | Register using the verified Clerk email |
| `POST /api/mwm/profile` | Complete a legacy registration's designation, organisation, phone, city, district and build-a-thon |
| `POST /api/mwm/consent` | Update your public listing, district count and feature choices from your private passport |
| `POST /api/mwm/entry` | Create an entry with optional `invite_handles` and `draftId` for an uploaded proof |
| `POST /api/mwm/entry/:id` | Lead resubmits or edits the roster using `revision`, `invite_handles`, and `revoke_handles` |
| `POST /api/mwm/invite/:entryId` | Accept or decline a pending invitation |
| `POST /api/mwm/upload-url` | Request a proof upload for a draft or an existing entry |
| `POST /api/mwm/photo` | Save your passport photo: raw WebP/JPEG body, up to 2 MB, stored through the R2 binding; deletes the previous one |
| `GET /api/mwm/photo` | Your own photo bytes (private, no-store) |
| `DELETE /api/mwm/photo` | Remove your passport photo |

Writes require the accounts flag, a Clerk session with a verified email, and an allowed origin.
New registrations also require the published registration window to be open.
`MWM_LIMITER` allows 60 authenticated reads of `/me` and writes per minute per Clerk user.
`MWM_PUBLIC_LIMITER` allows 120 public reads and guest `/me` requests per minute per IP.
Local runs without the bindings use the same budgets in the isolate-local limiter. Declined and
revoked invitations are omitted from `/me`.

Public reads are `GET /api/mwm/challenges`, `GET /api/mwm/challenges/:week`,
`GET /api/mwm/passport/:handle`, `GET /api/mwm/entry/:id`, and `GET /api/mwm/map`.
Challenges reveal their brief after the server clock reaches the drop time. Passport and entry
responses use the shared publication policy, and the map counts public entries by lead district.
Either public listing consent or the separate map count opt-in includes an eligible participant in
anonymous district totals. Under-18s can opt in to the district count. The consent update rejects
public listing for under-18s and preserves the saved map choice when the map flag is omitted.
Withdrawing listing consent hides the public passport and affected team builds as caches expire
within 60 seconds.
Public passports derive stamps, dates, accepted weeks and milestones from published entries only.
WhatsApp phone is visible to the participant and organizers.

Organizers use `GET /api/admin/mwm/data` for participants, entries and rosters, active and superseded
findings, and legacy row counts. `POST /api/admin/mwm/decide` applies a decision to the supplied
revision. Acceptance revokes pending invitations in the same transaction before locking the roster.
Before acceptance the server checks that the GitHub repository is public and has a README.
Set the optional server-side `NUXT_GITHUB_TOKEN` for higher limits. A missing/private repository
or missing README returns 409. GitHub unavailability returns 503 and can be overridden by the
organizer. The override is stored in the review note and history.
`NUXT_MWM_REPO_CHECK=off` skips the check only in dev. Use it for the local browser smoke test.
The API script exercises GitHub response handling through an in-process fetch stub.
`POST /api/admin/mwm/finding/:id/supersede` records who superseded a finding and when.
`GET /api/admin/mwm/photo?participant=…` returns a participant's passport photo bytes and
`POST /api/admin/mwm/photo/remove` deletes an inappropriate one. Photos are private to the participant and
organizers: `/me` carries a same-origin `photoUrl`, and no public response or CSV export includes a photo.
`GET /api/admin/mwm/export?kind=participants` and `?kind=entries` download formula-neutralized CSVs.
The admin Participants download also includes the profile fields from its authorized data response.

The legacy `mwm_registrations` and `mwm_submissions` tables remain in place for the pre-deploy
empty-table check. Both counts should be zero. The Clerk-backed routes send registration mail
through Brevo, and the Google Form mirror is off for accounts.

## Interest form

`interest_responses`: `POST /api/interest` inserts, `/api/admin/interest/data` reads every row
(newest first, arrays parsed back from JSON text, `in_organization` back to a boolean) and
`/api/admin/interest/status` sets `status`. Arrays are JSON text (`json_valid` CHECKs), booleans
0/1/NULL, `created_at` ISO-8601 UTC text, ids are the Supabase uuids. The length CHECKs match
`MAX_LEN` in `shared/interest/validate.ts`. **Updates may change `status` and nothing else** on
`interest_responses` and `mwm_submissions`: a `BEFORE UPDATE` trigger lists every other column and
aborts if one changes, so a NEW COLUMN MUST BE ADDED TO ITS TRIGGER (SQLite has no
`to_jsonb(new) - 'status'`).

## Admin access (`admin_users`)

Anyone can create a Clerk account and sign in at `/admin/login`. Requesting organizer access adds a
row with `organizer = 0` ("waiting for approval"). Explicit grants use `organizer = 1, via_bootstrap = 0`.
The bootstrap owner (`NUXT_ADMIN_OWNER_EMAIL`, a verified email on their Clerk user) is always an
organizer and approves others on **/admin/organizers**. The same from a terminal:

```bash
# who is waiting
npx wrangler d1 execute makerfaire-kochi --remote --command "SELECT email, name, requested_at FROM admin_users WHERE organizer = 0"
# approve
npx wrangler d1 execute makerfaire-kochi --remote --command "UPDATE admin_users SET organizer = 1, via_bootstrap = 0, decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), decided_by = 'cli' WHERE email = 'x@y.com'"
# revoke (takes effect on their next request)
npx wrangler d1 execute makerfaire-kochi --remote --command "UPDATE admin_users SET organizer = 0, via_bootstrap = 0, decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), decided_by = 'cli' WHERE email = 'x@y.com'"
```

Use `--local` instead of `--remote` for `npm run dev`. Access is keyed by `clerk_user_id`. Apply
`0005` before deploying the updated admin routes. It backfills `via_bootstrap = 1` for grants with
`decided_by = 'bootstrap'`. These rows are kept, but session and protected admin requests return
403 if Clerk no longer verifies the configured owner email for the account. Explicitly approved
organizers keep their access when the configured owner email changes.

### One-shot copy from Supabase

```bash
npm run migrate:supabase                       # read Supabase (.env), write and print a private export path
npm run migrate:supabase -- --apply            # run it on the LOCAL D1 and verify each source ID
npm run migrate:supabase -- --apply --remote   # the same on production
npm run migrate:supabase -- --from-json f.json --apply   # test with a JSON array of rows
npm run migrate:supabase -- --reconcile --remote        # compare source IDs and statuses on production, read-only
```

It needs `NUXT_PUBLIC_SUPABASE_URL` + `NUXT_SUPABASE_SERVICE_ROLE_KEY`, pages through PostgREST
1000 rows at a time, writes `INSERT OR IGNORE` to import each ID once, and prints counts and the
export path. A row over a length cap (Supabase added its caps `NOT VALID`) is warned about
and skipped by D1. A missing source ID fails verification even when later D1 rows make the totals match.

For the final cutover, briefly pause admin status edits on Supabase and D1. Run the final copy,
then run `--reconcile` against the same D1 target. It reads only IDs and statuses and reports counts.
Missing source rows or status mismatches fail the check. D1-only rows are counted separately.
The copy leaves existing D1 statuses in place, so a rerun cannot fix a mismatch. Resolve any
mismatches before switching traffic, then resume status edits on D1 after cutover.

## R2: proof videos

Proof videos go straight from the browser to R2 on a 15-minute presigned PUT. Send the returned
`Content-Type` and `If-None-Match: *` headers with the original file as the body. The browser supplies
the signed `Content-Length` automatically. Attaching the upload checks those metadata in R2 against
the single-use intent, which expires 24 hours after it is issued. Organizers watch the entry's attached proof through `GET /api/admin/mwm/video?id=…`
(a 10-minute signed link).

1. **R2 → Create bucket**, private (no public access, no custom domain), e.g. `mwm-proof`.
2. **R2 → Manage API tokens → Create**: *Object Read & Write*, scoped to that bucket only.
   Copy the access key id and secret; the account id is in the R2 overview.
3. Bucket **Settings → CORS policy**:
   ```json
   [{ "AllowedOrigins": ["https://makerfaire.in", "http://localhost:3000"],
      "AllowedMethods": ["PUT", "HEAD"], "AllowedHeaders": ["Content-Type", "If-None-Match"], "MaxAgeSeconds": 3600 }]
   ```
4. Bucket **Settings → Object lifecycle rules**: delete objects with prefix `proof/` after 120 days.
   Do not add a rule for `mwm/photos/`: passport photos live as long as the account keeps them.
5. Passport photos use the same bucket through the Worker's R2 binding (`MWM_BUCKET` in `wrangler.jsonc`):
   the Worker receives each photo (<= 2 MB) and writes it itself, so photos need no CORS rule and no
   `NUXT_R2_*` keys. Only proof videos use the presigned PUT, the CORS rule and the keys.

The endpoint issues new intents only when `NUXT_PUBLIC_MWM_UPLOADS` is enabled and R2 is configured.
Verify the browser PUT with the flag enabled locally before enabling it for participants. For the local
API smoke test with uploads enabled, set `NUXT_PUBLIC_MWM_UPLOADS=true` for both the dev server and test.

## Environment

```
# Server-only
NUXT_R2_ACCOUNT_ID=...
NUXT_R2_ACCESS_KEY_ID=...
NUXT_R2_SECRET_ACCESS_KEY=...
NUXT_R2_BUCKET=mwm-proof
# Accounts launch gate. Enable after verifying production Clerk sign-in.
NUXT_PUBLIC_MWM_ACCOUNTS=false
# Public links on the page, and the upload switch (true once R2 is set up)
NUXT_PUBLIC_MWM_REGISTER_URL=
NUXT_PUBLIC_MWM_REPO_URL=
NUXT_PUBLIC_MWM_TEMPLATE_URL=
NUXT_PUBLIC_MWM_CHAT_URL=
NUXT_PUBLIC_MWM_UPLOADS=true
```

Confirmation mail uses the same Brevo settings as the volunteer mail.
