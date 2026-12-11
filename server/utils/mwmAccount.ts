import type { H3Event } from 'h3'
import type { EntryMemberRow, EntryRow, MwmAdminData, OwnParticipant, ParticipantDetails, ParticipantRow, PassportStamp } from '../../shared/mwm/types'
import { generateHandle, generatePassportNumber } from '../../shared/mwm/validate'
import { assertSameOrigin, requireClerkUser } from './clerkAuth'
import { insertRow, useD1, type D1Database } from './d1'
import { limited } from './edgeLimit'
import { clientIp } from './rateLimit'

export function mwmAccountsEnabled(event: H3Event): boolean {
  const value: unknown = useRuntimeConfig(event).public.mwm.accounts
  return value === true || value === 'true'
}

export async function requireMwmWrite(event: H3Event) {
  if (!mwmAccountsEnabled(event)) {
    throw createError({ statusCode: 503, statusMessage: 'Registration opens soon' })
  }
  assertSameOrigin(event)
  const user = await requireClerkUser(event)
  await limitMwmAccount(event, user.userId)
  return user
}

export async function limitMwmAccount(event: H3Event, userId: string) {
  if (await limited(event, userId, 'account')) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Try again later.' })
  }
}

export async function limitMwmRead(event: H3Event) {
  if (await limited(event, clientIp(event), 'public')) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Try again later.' })
  }
}

export function getParticipantByClerk(db: D1Database, clerkUserId: string) {
  return db.prepare('SELECT * FROM mwm_participants WHERE clerk_user_id = ?')
    .bind(clerkUserId).first<ParticipantRow>()
}

export async function disqualified(db: D1Database, participantId: string): Promise<boolean> {
  return !!(await db.prepare('SELECT 1 FROM mwm_disqualified WHERE participant_id = ?')
    .bind(participantId).first())
}

export async function requireMwmParticipant(event: H3Event, active = true) {
  const user = await requireMwmWrite(event)
  const db = useD1(event)
  const participant = await getParticipantByClerk(db, user.userId)
  if (!participant) throw createError({ statusCode: 403, statusMessage: 'Register for Make with Makey first' })
  if (active) await assertMwmActive(db, participant.id)
  return { db, participant }
}

export async function assertMwmActive(db: D1Database, participantId: string) {
  if (await disqualified(db, participantId)) {
    throw createError({ statusCode: 403, statusMessage: 'Participant is disqualified' })
  }
}

/** D1 can wrap the SQLite constraint message in an Error cause. */
export function mwmSqlError(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  return error.cause ? `${error.message} ${mwmSqlError(error.cause)}` : error.message
}

export async function createParticipant(
  db: D1Database, user: { userId: string, email: string }, details: ParticipantDetails,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    let created: boolean
    try {
      const { meta } = await insertRow(db, 'mwm_participants', {
        id: crypto.randomUUID(),
        clerk_user_id: user.userId,
        email: user.email,
        handle: generateHandle(details.name, Math.random),
        passport_number: generatePassportNumber(Math.random),
        ...details,
      }, 'ON CONFLICT(clerk_user_id) DO NOTHING')
      created = meta.changes === 1
    } catch (error) {
      if (attempt < 4 && /UNIQUE constraint failed: mwm_participants\.(?:handle|passport_number)\b/.test(mwmSqlError(error))) continue
      throw error
    }
    const participant = await getParticipantByClerk(db, user.userId)
    if (!participant) throw createError({ statusCode: 500, statusMessage: 'Could not load your registration' })
    return { participant, created }
  }
  throw createError({ statusCode: 500, statusMessage: 'Could not save your registration' })
}

export function ownParticipant({ clerk_user_id: _clerkUserId, photo_key: _photoKey, ...participant }: ParticipantRow): OwnParticipant {
  return participant
}

export function adminMwmParticipants(db: D1Database) {
  return db.prepare(
    `SELECT p.id, p.email, p.name, p.handle, p.passport_number, p.city, p.district, p.buildathon, p.github_username,
            p.designation, p.designation_other, p.organisation, p.phone,
            p.under18, p.guardian_consent, p.public_listing_consent, p.map_count_consent, p.feature_consent, p.created_at, p.updated_at,
            (d.participant_id IS NOT NULL) AS disqualified, (p.photo_key IS NOT NULL) AS has_photo
     FROM mwm_participants p LEFT JOIN mwm_disqualified d ON d.participant_id = p.id
     ORDER BY p.created_at DESC, p.id`,
  ).all<MwmAdminData['participants'][number]>()
}

type RosterMember = Omit<EntryMemberRow, 'week'> & Pick<ParticipantRow, 'handle' | 'name' | 'district' | 'under18' | 'public_listing_consent'> & {
  disqualified: 0 | 1
}
type JoinedEntry = EntryRow & {
  review_requested_at: string | null
  stamp_entry_id: string | null
  stamped_at: string | null
  member_id: string | null
  member_role: RosterMember['role']
  member_state: RosterMember['state']
  member_handle: RosterMember['handle']
  member_name: RosterMember['name']
  member_district: RosterMember['district']
  member_under18: RosterMember['under18']
  member_consent: RosterMember['public_listing_consent']
  member_disqualified: RosterMember['disqualified']
}

type EntryScope = { participantId: string } | { entryId: string } | { accepted: true }

/** Join each entry with its roster in one read, scoped before expanding the roster. */
export async function loadMwmEntries(db: D1Database, scope?: EntryScope) {
  const participantId = scope && 'participantId' in scope ? scope.participantId : null
  let where = ''
  const args: string[] = []
  if (participantId !== null) {
    where = `WHERE e.id IN (SELECT entry_id FROM mwm_entry_members WHERE participant_id = ? AND state = 'confirmed')`
    args.push(participantId, participantId)
  } else if (scope && 'entryId' in scope) {
    where = 'WHERE e.id = ?'
    args.push(scope.entryId)
  } else if (scope) {
    where = "WHERE e.status = 'accepted'"
  }

  const { results } = await db.prepare(
    `SELECT e.*, m.participant_id AS member_id, m.role AS member_role, m.state AS member_state,
            p.handle AS member_handle, p.name AS member_name, p.district AS member_district,
            p.under18 AS member_under18, p.public_listing_consent AS member_consent,
            (d.participant_id IS NOT NULL) AS member_disqualified,
            ${scope ? 'NULL AS review_requested_at' : `
              CASE WHEN e.status = 'pending_review' THEN COALESCE((
                SELECT MAX(log.created_at) FROM mwm_review_log log
                WHERE log.entry_id = e.id AND log.new_status = 'pending_review'
              ), e.submitted_at) END AS review_requested_at`},
            ${participantId === null ? 'NULL AS stamp_entry_id, NULL AS stamped_at' : 's.entry_id AS stamp_entry_id, s.stamped_at'}
     FROM mwm_entries e LEFT JOIN mwm_entry_members m ON m.entry_id = e.id
     LEFT JOIN mwm_participants p ON p.id = m.participant_id
     LEFT JOIN mwm_disqualified d ON d.participant_id = p.id
     ${participantId === null ? '' : 'LEFT JOIN mwm_stamps s ON s.entry_id = e.id AND s.participant_id = ?'}
     ${where}
     ORDER BY e.submitted_at DESC, e.id, m.role, p.handle`,
  ).bind(...args).all<JoinedEntry>()

  const entries = new Map<string, {
    entry: EntryRow, members: RosterMember[], stamp: PassportStamp | null, reviewRequestedAt: string | null
  }>()
  for (const row of results) {
    const {
      member_id, member_role, member_state, member_handle, member_name, member_district,
      member_under18, member_consent, member_disqualified, stamp_entry_id, stamped_at, review_requested_at, ...entry
    } = row
    let group = entries.get(entry.id)
    if (!group) {
      const stamp = stamp_entry_id === null ? null
        : { entry_id: stamp_entry_id, week: entry.week, stamped_at, on_time: entry.week !== 0 && entry.on_time === 1 }
      group = { entry, members: [], stamp, reviewRequestedAt: review_requested_at }
      entries.set(entry.id, group)
    }
    if (member_id !== null) group.members.push({
      entry_id: entry.id, participant_id: member_id, role: member_role, state: member_state,
      handle: member_handle, name: member_name, district: member_district,
      under18: member_under18, public_listing_consent: member_consent, disqualified: member_disqualified,
    })
  }
  return [...entries.values()]
}
