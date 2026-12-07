import type { EntryRow, OwnParticipant } from '../../../../shared/mwm/types'

const participantColumns = [
  'id', 'email', 'name', 'handle', 'passport_number', 'city', 'district', 'buildathon', 'github_username',
  'designation', 'designation_other', 'organisation', 'phone',
  'under18', 'guardian_consent', 'public_listing_consent', 'map_count_consent', 'feature_consent',
  'disqualified', 'created_at', 'updated_at',
] as const satisfies readonly (keyof OwnParticipant | 'disqualified')[]

const entryColumns = [
  'id', 'lead_id', 'week', 'team_name', 'project_title', 'summary', 'build_type', 'repo_url', 'demo_url', 'video_url',
  'bom_cost_inr', 'ai_used', 'ai_disclosure', 'feature_consent', 'public_listing_consent', 'checklist', 'on_time',
  'status', 'reject_reason', 'reviewer_note', 'reviewed_by', 'reviewed_at', 'revision', 'submitted_at', 'updated_at',
] as const satisfies readonly (keyof EntryRow)[]

function csvCell(value: unknown) {
  const text = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

function csv<K extends string>(columns: readonly K[], rows: ReadonlyArray<Record<K, unknown>>) {
  return [columns.join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\r\n') + '\r\n'
}

export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { kind } = getQuery(event)
  if (kind !== 'participants' && kind !== 'entries') {
    throw createError({ statusCode: 400, statusMessage: 'Choose participants or entries' })
  }
  const db = useD1(event)
  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="mwm-${kind}.csv"`)
  if (kind === 'participants') {
    return csv(participantColumns, (await adminMwmParticipants(db)).results)
  }
  const { results } = await db.prepare(
    `SELECT ${entryColumns.join(', ')} FROM mwm_entries ORDER BY submitted_at DESC, id`,
  ).all<EntryRow>()
  return csv(entryColumns, results)
})
