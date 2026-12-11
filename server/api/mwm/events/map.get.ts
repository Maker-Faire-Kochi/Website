import { KERALA_DISTRICTS, type KeralaDistrict } from '../../../../shared/mwm/places'
import type { EventMapPoint } from '../../../../shared/mwm/events'

/**
 * Where requests come from: one anonymous point per pending or approved request, plus district totals.
 * The seed is a hash of the id, so the dot keeps its place without exposing the id itself.
 */
export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const { results } = await useD1(event)
    .prepare(`SELECT id, district, status FROM mwm_events WHERE status IN ('pending', 'approved') ORDER BY created_at`)
    .all<{ id: string, district: KeralaDistrict, status: 'pending' | 'approved' }>()

  const districts = new Map(KERALA_DISTRICTS.map(district => [district, { district, requests: 0, approved: 0 }]))
  const points: EventMapPoint[] = []
  for (const row of results) {
    const totals = districts.get(row.district)
    if (!totals) continue
    totals.requests++
    if (row.status === 'approved') totals.approved++
    points.push({ seed: await shortHash(row.id), district: row.district, status: row.status })
  }
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return { points, districts: [...districts.values()] }
})

async function shortHash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mwm-event-dot:' + value))
  return [...new Uint8Array(digest).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('')
}
