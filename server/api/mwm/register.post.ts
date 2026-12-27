import { registrationIsOpen } from '../../../shared/mwm/schedule'
import type { ParticipantInput } from '../../../shared/mwm/types'
import { validateParticipant } from '../../../shared/mwm/validate'
import { mwmWelcome, sendMail } from '../../utils/mailer'

export default defineEventHandler(async (event) => {
  const user = await requireMwmWrite(event)
  const body = await readJsonBodyLimited<Partial<ParticipantInput>>(event, 64 * 1024)
  const db = useD1(event)
  if (!registrationIsOpen(new Date(), (await readMwmSprint(db)).deadline)) {
    const participant = await getParticipantByClerk(db, user.userId)
    if (participant) return { ok: true, participant: ownParticipant(participant) }
    throw createError({ statusCode: 400, statusMessage: 'Registration is closed' })
  }
  // Answer like success for the legacy form honeypot.
  if (typeof body?.website === 'string' && body.website.trim()) return { ok: true }

  const result = validateParticipant(body)
  if (!result.ok) {
    throw createError({ statusCode: 400, statusMessage: 'Validation failed', data: { errors: result.errors } })
  }

  const { participant, created } = await createParticipant(db, user, result.data)
  if (created) await sendMail({ to: participant.email, ...mwmWelcome(participant.name, await publicMwmSprint(event)) })
  return { ok: true, participant: ownParticipant(participant) }
})
