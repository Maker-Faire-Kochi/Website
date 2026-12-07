import { isParticipantPublic, publicPassport } from '../../../../shared/mwm/publish'
import type { ParticipantRow } from '../../../../shared/mwm/types'
import { HANDLE_RE } from '../../../../shared/mwm/validate'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const handle = getRouterParam(event, 'handle') ?? ''
  if (!HANDLE_RE.test(handle)) throw mwmNotFound()

  const db = useD1(event)
  const participant = await db.prepare(
    `SELECT p.id, p.name, p.city, p.district, p.handle, p.passport_number, p.under18, p.public_listing_consent,
            (d.participant_id IS NOT NULL) AS disqualified
     FROM mwm_participants p LEFT JOIN mwm_disqualified d ON d.participant_id = p.id WHERE p.handle = ?`,
  ).bind(handle).first<Pick<ParticipantRow, 'id' | 'name' | 'city' | 'district' | 'handle' | 'passport_number' |
    'under18' | 'public_listing_consent'> & { disqualified: 0 | 1 }>()
  if (!participant || !isParticipantPublic(participant)) throw mwmNotFound()

  const entries = await loadMwmEntries(db, { participantId: participant.id })
  const passport = publicPassport(participant, entries)
  if (!passport) throw mwmNotFound()
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return passport
})
