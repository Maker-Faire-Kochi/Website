import type { ProfileInput } from '../../../shared/mwm/types'
import { validateProfile } from '../../../shared/mwm/validate'

export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  const result = validateProfile(await readJsonBodyLimited<Partial<ProfileInput>>(event, 4096))
  if (!result.ok) {
    throw createError({ statusCode: 400, statusMessage: 'Validation failed', data: { errors: result.errors } })
  }
  const { designation, designation_other, organisation, phone, city, district, buildathon } = result.data
  const { meta } = await db.prepare(
    `UPDATE mwm_participants SET designation = ?, designation_other = ?, organisation = ?, phone = ?,
       city = ?, district = ?, buildathon = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND designation = 'other' AND designation_other IS NULL`,
  ).bind(designation, designation_other, organisation, phone, city, district, buildathon, participant.id).run()
  if (!meta.changes) throw createError({ statusCode: 409, statusMessage: 'Your profile is already complete' })
  return { ok: true }
})
