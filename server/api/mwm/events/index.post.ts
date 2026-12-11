import { validateEventRequest, type EventRequestInput } from '../../../../shared/mwm/events'
import { mwmEventReceivedMail, sendMail } from '../../../utils/mailer'

const WINDOW_MS = 15 * 60 * 1000
/** Per IP: generous, since a campus shares one address. Per email stays tight. */
const MAX_PER_IP = 10
const MAX_PER_EMAIL = 5
/** Open requests one email may have waiting at once. */
const MAX_PENDING_PER_EMAIL = 5

/** Public, no sign-in: anyone may ask to host an event. Nothing is listed until an organizer approves it. */
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const ip = clientIp(event)
  if (await limited(event, `events:${ip}`, 'public')) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Try again later.' })
  }
  const body = await readJsonBodyLimited<Partial<Record<keyof EventRequestInput, unknown>>>(event, 32 * 1024)

  // Answer like success so a bot has nothing to adapt to.
  if (typeof body?.website === 'string' && body.website.trim()) return { ok: true, id: crypto.randomUUID() }

  const result = validateEventRequest(body || {})
  if (!result.ok) {
    throw createError({ statusCode: 400, statusMessage: 'Validation failed', data: { errors: result.errors } })
  }
  const row = result.data
  if (rateLimited(`events:ip:${ip}`, MAX_PER_IP, WINDOW_MS) ||
    rateLimited(`events:email:${row.contact_email}`, MAX_PER_EMAIL, WINDOW_MS)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Try again later.' })
  }

  const db = useD1(event)
  const open = await db.prepare(`SELECT count(*) AS n FROM mwm_events WHERE contact_email = ? AND status = 'pending'`)
    .bind(row.contact_email).first<{ n: number }>()
  if ((open?.n ?? 0) >= MAX_PENDING_PER_EMAIL) {
    throw createError({ statusCode: 429, statusMessage: 'You already have several requests waiting for review.' })
  }

  const id = crypto.randomUUID()
  try {
    await insertRow(db, 'mwm_events', { id, ...row })
  } catch (err) {
    console.error('[events] insert failed', err instanceof Error ? err.message : err)
    throw createError({ statusCode: 500, statusMessage: 'Could not save the request' })
  }
  await sendMail({ to: row.contact_email, ...mwmEventReceivedMail(row.contact_name, row.title, row.starts_at) })
  return { ok: true, id }
})
