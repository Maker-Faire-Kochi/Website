import type { FindingRow, MwmAdminData } from '../../../../shared/mwm/types'
import { REVIEW_HOURS } from '../../../../shared/mwm/schedule'

export default defineEventHandler(async (event): Promise<MwmAdminData> => {
  await requireConfiguredOwner(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const db = useD1(event)
  const [participants, entries, findings, legacyCounts] = await Promise.all([
    adminMwmParticipants(db),
    loadMwmEntries(db),
    db.prepare('SELECT * FROM mwm_findings ORDER BY created_at DESC, id').all<FindingRow>(),
    db.prepare(
      `SELECT (SELECT count(*) FROM mwm_registrations) AS registrations,
              (SELECT count(*) FROM mwm_submissions) AS submissions`,
    ).first<MwmAdminData['legacyCounts']>(),
  ])
  return {
    asOf: new Date().toISOString(),
    participants: participants.results,
    entries: entries.map(({ entry, members, reviewRequestedAt }) => {
      const requested = Date.parse(reviewRequestedAt ?? '')
      return {
        ...entry,
        roster: members.map(({ participant_id, role, state }) => ({ participant_id, role, state })),
        review_due_at: Number.isFinite(requested) ? new Date(requested + REVIEW_HOURS * 3_600_000).toISOString() : null,
      }
    }),
    findings: findings.results,
    legacyCounts: legacyCounts!,
  }
})
