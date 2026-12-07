import { KERALA_DISTRICTS } from '../../../shared/mwm/places'
import { isEntryPublic, isParticipantCounted } from '../../../shared/mwm/publish'
import type { ParticipantRow } from '../../../shared/mwm/types'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const db = useD1(event)
  const [{ results: participants }, entries] = await Promise.all([
    db.prepare(
      `SELECT p.district, p.public_listing_consent, p.map_count_consent, (d.participant_id IS NOT NULL) AS disqualified
       FROM mwm_participants p LEFT JOIN mwm_disqualified d ON d.participant_id = p.id`,
    ).all<Pick<ParticipantRow, 'district' | 'public_listing_consent' | 'map_count_consent'> & { disqualified: 0 | 1 }>(),
    loadMwmEntries(db, { accepted: true }),
  ])

  const districts = new Map(KERALA_DISTRICTS.map((district) => [district, { district, participants: 0, entries: 0 }]))
  for (const participant of participants) {
    if (isParticipantCounted(participant)) districts.get(participant.district)!.participants++
  }
  for (const { entry, members } of entries) {
    if (isEntryPublic(entry, members)) {
      const lead = members.find((member) => member.participant_id === entry.lead_id)!
      districts.get(lead.district)!.entries++
    }
  }
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return { districts: [...districts.values()] }
})
