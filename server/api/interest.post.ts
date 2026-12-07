import { validateInterestInput } from '../../shared/interest/validate'
import type { InterestFormInput } from '../../shared/interest/types'

const WINDOW_MS = 15 * 60 * 1000
const MAX = 8
const MAX_BODY_BYTES = 64 * 1024

export default defineEventHandler(async (event) => {
  const body = await readJsonBodyLimited<Partial<InterestFormInput>>(event, MAX_BODY_BYTES)

  // Honeypot: answer like a success so a bot has nothing to adapt to.
  if (typeof body?.website === 'string' && body.website.trim()) {
    return { ok: true }
  }

  const ip = clientIp(event)
  const emailKey = typeof body?.email === 'string' ? body.email.toLowerCase().trim() : ''
  if (
    rateLimited(`interest:ip:${ip}`, MAX, WINDOW_MS) ||
    (emailKey && rateLimited(`interest:email:${emailKey}`, MAX, WINDOW_MS))
  ) {
    throw createError({ statusCode: 429, statusMessage: 'Too many submissions. Try again later.' })
  }

  const result = validateInterestInput(body || {})
  if (!result.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Validation failed',
      data: { errors: result.errors },
    })
  }

  // D1 stores arrays as JSON text; insertRow turns booleans into 0/1.
  const row: Record<string, unknown> = { id: crypto.randomUUID() }
  for (const [k, v] of Object.entries(result.data)) row[k] = Array.isArray(v) ? JSON.stringify(v) : v
  try {
    await insertRow(useD1(event), 'interest_responses', row)
  } catch (err) {
    console.error('[interest] insert failed', err instanceof Error ? err.message : err)
    throw createError({ statusCode: 500, statusMessage: 'Could not save your response' })
  }

  return { ok: true }
})
