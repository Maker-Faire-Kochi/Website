import type { InterestResponseRow } from '../../../../shared/interest/types'

const ARRAYS = ['participation', 'project_categories', 'volunteer_areas'] as const

/** Organizers only: every interest response, newest first (D1 has no 1000-row page cap). */
export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  const { results } = await useD1(event)
    .prepare('SELECT * FROM interest_responses ORDER BY created_at DESC, id')
    .all<Record<string, unknown>>()
  return results.map((r) => {
    for (const k of ARRAYS) r[k] = typeof r[k] === 'string' ? JSON.parse(r[k] as string) : null
    r.in_organization = r.in_organization == null ? null : r.in_organization === 1
    return r as unknown as InterestResponseRow
  })
})
