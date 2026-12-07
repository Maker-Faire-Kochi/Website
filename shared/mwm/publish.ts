import { rewardsFor } from './rewards'
import type { EntryMemberRow, EntryRow, ParticipantRow, PassportStamp } from './types'

type ParticipantVisibility = Pick<ParticipantRow, 'under18' | 'public_listing_consent'> & { disqualified: boolean | 0 | 1 }
type PassportParticipant = Pick<ParticipantRow, 'id' | 'name' | 'city' | 'district' | 'handle' | 'passport_number'> & ParticipantVisibility
type EntryVisibility = Pick<EntryRow, 'id' | 'lead_id' | 'status' | 'public_listing_consent'>
type PublicationMember = Pick<EntryMemberRow, 'entry_id' | 'participant_id' | 'state'> & ParticipantVisibility
type PassportEntry = EntryVisibility & Pick<EntryRow, 'week' | 'on_time'>
type PassportGroup = { entry: PassportEntry, members: readonly PublicationMember[], stamp: PassportStamp | null }

export function isParticipantPublic(participant: ParticipantVisibility): boolean {
  return participant.under18 === 0 && participant.public_listing_consent === 1 && !participant.disqualified
}

/** Consenting minors can appear in anonymous district totals only. */
export function isParticipantCounted(
  participant: Pick<ParticipantVisibility, 'public_listing_consent' | 'disqualified'> & Pick<ParticipantRow, 'map_count_consent'>,
): boolean {
  return !participant.disqualified && (participant.map_count_consent === 1 || participant.public_listing_consent === 1)
}

export function isEntryPublic(entry: EntryVisibility, members: readonly PublicationMember[]): boolean {
  if (entry.status !== 'accepted' || entry.public_listing_consent !== 1) return false
  const confirmed = members.filter((member) => member.entry_id === entry.id && member.state === 'confirmed')
  return confirmed.some((member) => member.participant_id === entry.lead_id) && confirmed.every(isParticipantPublic)
}

export function publicEntry(entry: EntryRow, members: readonly PublicationMember[]) {
  if (!isEntryPublic(entry, members)) return null
  const { id, week, team_name, project_title, summary, repo_url, demo_url, video_url } = entry
  return { id, week, team_name, project_title, summary, repo_url, demo_url, video_url }
}

function belongsTo(participant: PassportParticipant, { entry, members }: PassportGroup) {
  return members.some((member) =>
    member.entry_id === entry.id && member.participant_id === participant.id && member.state === 'confirmed',
  )
}

function passportDetails(participant: PassportParticipant, groups: readonly PassportGroup[]) {
  const { name, city, district, handle, passport_number } = participant
  const rewards = rewardsFor(groups.map(({ entry }) => entry), !!participant.disqualified)
  return {
    name, city, district, handle, passport_number, helloMaker: rewards.helloMaker,
    stamps: participant.disqualified ? [] : groups.flatMap(({ stamp }) => stamp ? [stamp] : []).sort((a, b) => a.week - b.week),
    milestone: rewards.acceptedBuilds, stickerWeeks: rewards.stickerWeeks, finisher: rewards.finisher,
  }
}

export function ownPassport(participant: PassportParticipant, entries: readonly PassportGroup[]) {
  const confirmed = entries.filter((group) => belongsTo(participant, group))
  return {
    ...passportDetails(participant, confirmed),
    disqualified: !!participant.disqualified,
    states: confirmed.map(({ entry }) => ({ week: entry.week, status: entry.status })),
  }
}

export function publicPassport(participant: PassportParticipant, entries: readonly PassportGroup[]) {
  if (!isParticipantPublic(participant)) return null
  return passportDetails(participant, entries.filter((group) => belongsTo(participant, group) && isEntryPublic(group.entry, group.members)))
}
