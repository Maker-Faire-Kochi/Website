import type { FindingRow, MwmAdminData } from '../../../../shared/mwm/types'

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
    participants: participants.results,
    entries: entries.map(({ entry, members }) => ({
      ...entry,
      roster: members.map(({ participant_id, role, state }) => ({ participant_id, role, state })),
    })),
    findings: findings.results,
    legacyCounts: legacyCounts!,
  }
})
