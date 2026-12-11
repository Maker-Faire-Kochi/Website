import { rewardsFor } from '../../../shared/mwm/rewards'
import { ownPassport } from '../../../shared/mwm/publish'
import type { MwmInvitation } from '../../../shared/mwm/types'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  if (!mwmAccountsEnabled(event)) return { enabled: false }
  const userId = await optionalClerkUserId(event)
  if (!userId) {
    await limitMwmRead(event)
    return { enabled: true, signedIn: false }
  }
  await limitMwmAccount(event, userId)

  const db = useD1(event)
  const [user, participant] = await Promise.all([
    clerkFor(event).users.getUser(userId), getParticipantByClerk(db, userId),
  ])
  const prefill = { enabled: true, signedIn: true, email: verifiedEmail(user), name: clerkUserName(user) }
  if (!participant) {
    return {
      ...prefill, registered: false, participant: null, disqualified: false, rewards: null, passport: null,
      entries: [], invites: [], hasPhoto: false, photoUrl: null,
    }
  }

  const [isDisqualified, groups, { results: invites }, photoUrl] = await Promise.all([
    disqualified(db, participant.id), loadMwmEntries(db, { participantId: participant.id }),
    db.prepare(
      `SELECT e.id AS entryId, e.week, e.team_name, e.project_title, p.name AS leadName
       FROM mwm_entry_members m JOIN mwm_entries e ON e.id = m.entry_id
       JOIN mwm_participants p ON p.id = e.lead_id
       WHERE m.participant_id = ? AND m.state = 'invited'
       ORDER BY e.submitted_at DESC, e.id`,
    ).bind(participant.id).all<MwmInvitation>(),
    // Private, owner-only: the same-origin photo route (it reads only the caller's own row).
    // The version busts the browser cache after a change. Never add the photo to a public DTO.
    participant.photo_key ? `/api/mwm/photo?v=${encodeURIComponent(participant.photo_updated_at || '')}` : null,
  ])
  // Full details only for confirmed members; invitees get the summary above, former invitees nothing.
  const confirmed = groups.filter(({ members }) =>
    members.some((m) => m.participant_id === participant.id && m.state === 'confirmed'))
  const entries = confirmed.map(({ entry, members }) => {
    const { reviewed_by: _reviewer, ...details } = entry
    return {
      ...details,
      roster: members.map(({ participant_id, handle, name, role, state }) => ({
        handle, role, state,
        name: participant_id === participant.id || state === 'invited' || state === 'confirmed' ? name : null,
      })),
    }
  })
  return {
    ...prefill, registered: true, participant: ownParticipant(participant), disqualified: isDisqualified,
    passport: ownPassport({ ...participant, disqualified: isDisqualified }, confirmed),
    rewards: rewardsFor(entries, isDisqualified), entries, invites,
    hasPhoto: !!participant.photo_key, photoUrl,
  }
})
