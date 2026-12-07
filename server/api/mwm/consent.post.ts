export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  const { public_listing_consent: listing, map_count_consent: mapCount, feature_consent: feature } = await readJsonBodyLimited<{
    public_listing_consent?: unknown, map_count_consent?: unknown, feature_consent?: unknown
  }>(event, 1024) || {}
  if (typeof listing !== 'boolean' || typeof feature !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Choose both consent settings' })
  }
  if (mapCount !== undefined && typeof mapCount !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid map count consent' })
  }
  if (listing && participant.under18 === 1) {
    throw createError({ statusCode: 400, statusMessage: 'Public listing is unavailable to under-18s' })
  }
  await db.prepare(
    `UPDATE mwm_participants SET public_listing_consent = ?, map_count_consent = COALESCE(?, map_count_consent), feature_consent = ?,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  ).bind(Number(listing), mapCount === undefined ? null : Number(mapCount), Number(feature), participant.id).run()
  return { ok: true }
})
