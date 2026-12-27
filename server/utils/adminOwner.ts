import type { H3Event } from 'h3'
import { clerkFor, clerkUserName, requireClerkUserId, verifiedEmail, type ClerkUser } from './clerkAuth'
import { useD1, type D1Database } from './d1'

/**
 * The bootstrap owner: always an organizer, the only one who can approve others.
 * Server-only; never put it in `public`.
 */
export function ownerEmailFromConfig(event?: H3Event): string {
  const config = event ? useRuntimeConfig(event) : useRuntimeConfig()
  return String(config.adminOwnerEmail || '').trim().toLowerCase()
}

export interface AdminOwner {
  id: string
  email: string
}

interface AdminSession {
  userId: string
  organizer: boolean
  email: string
  isOwner: boolean
  requested: boolean
  /** The owner said no, or removed them. */
  denied: boolean
}

function requireOwnerEmail(event: H3Event): string {
  const owner = ownerEmailFromConfig(event)
  if (!owner) throw createError({ statusCode: 503, statusMessage: 'Admin sign-in is not configured' })
  return owner
}

function isBootstrapOwner(owner: string, user: ClerkUser): boolean {
  return user.emailAddresses.some(
    (e) => e.verification?.status === 'verified' && e.emailAddress.trim().toLowerCase() === owner,
  )
}

function adminRow(db: D1Database, userId: string) {
  return db.prepare('SELECT email, organizer, via_bootstrap, decided_at FROM admin_users WHERE clerk_user_id = ?')
    .bind(userId).first<{ email: string, organizer: number, via_bootstrap: number, decided_at: string | null }>()
}

async function upsertBootstrapOwner(db: D1Database, userId: string, email: string, user: ClerkUser): Promise<void> {
  await db.prepare(
    `INSERT INTO admin_users (clerk_user_id, email, name, organizer, via_bootstrap, decided_at, decided_by)
     VALUES (?, ?, ?, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'bootstrap')
     ON CONFLICT (clerk_user_id) DO UPDATE SET
       email = excluded.email, name = excluded.name, organizer = 1,
       decided_at = CASE WHEN admin_users.organizer = 1 THEN admin_users.decided_at ELSE excluded.decided_at END,
       decided_by = CASE WHEN admin_users.organizer = 1 THEN admin_users.decided_by ELSE excluded.decided_by END,
       via_bootstrap = CASE WHEN admin_users.organizer = 1 THEN admin_users.via_bootstrap ELSE 1 END`,
  ).bind(userId, email, clerkUserName(user).slice(0, 200) || null).run()
}

/**
 * GET /api/admin/session reads the organizer request. The bootstrap owner is upserted as an
 * organizer, always. A user with no verified email is never enrolled.
 */
export function syncAdminUser(event: H3Event): Promise<AdminSession> {
  return adminSession(event, false)
}

export function enrollAdminUser(event: H3Event): Promise<AdminSession> {
  return adminSession(event, true)
}

async function adminSession(event: H3Event, enroll: boolean): Promise<AdminSession> {
  const owner = requireOwnerEmail(event)
  const userId = await requireClerkUserId(event)
  const user = await clerkFor(event).users.getUser(userId)
  const db = useD1(event)

  if (isBootstrapOwner(owner, user)) {
    await upsertBootstrapOwner(db, userId, owner, user)
    return { userId, organizer: true, email: owner, isOwner: true, requested: true, denied: false }
  }

  const email = verifiedEmail(user)
  if (enroll) {
    if (!email) throw createError({ statusCode: 403, statusMessage: 'A verified email is required' })
    await db.prepare(
      `INSERT INTO admin_users (clerk_user_id, email, name) VALUES (?, ?, ?)
       ON CONFLICT (clerk_user_id) DO NOTHING`,
    ).bind(userId, email, clerkUserName(user).slice(0, 200) || null).run()
  }
  const row = await adminRow(db, userId)
  if (row?.organizer === 1 && row.via_bootstrap === 1) {
    throw createError({ statusCode: 403, statusMessage: 'Organizer access required' })
  }
  return { userId, organizer: row?.organizer === 1, email, isOwner: false, requested: !!row, denied: row?.organizer === 0 && !!row.decided_at }
}

/**
 * Every protected /api/admin/** route: signed in (401) AND an organizer in `admin_users`,
 * or the bootstrap owner (403 otherwise). The D1 row is checked first, so an
 * explicitly approved organizer costs no Clerk user lookup. Bootstrap grants
 * must still match a verified email on the current Clerk account.
 * The organizers list also checks live identity for explicitly approved users.
 */
export async function requireConfiguredOwner(event: H3Event, identifyOwner = false): Promise<AdminOwner & { isOwner?: boolean }> {
  const owner = requireOwnerEmail(event)
  const userId = await requireClerkUserId(event)
  const db = useD1(event)
  const row = await adminRow(db, userId)
  const explicitGrant = row?.organizer === 1 && row.via_bootstrap === 0
  if (explicitGrant && !identifyOwner) return { id: userId, email: row.email }

  const user = await clerkFor(event).users.getUser(userId)
  if (isBootstrapOwner(owner, user)) {
    if (row?.organizer !== 1 || row.email !== owner) await upsertBootstrapOwner(db, userId, owner, user)
    return { id: userId, email: owner, isOwner: true }
  }
  if (explicitGrant) return { id: userId, email: row.email, isOwner: false }
  throw createError({ statusCode: 403, statusMessage: 'Organizer access required' })
}

/** Only the bootstrap owner (checked against Clerk, not D1) may approve or remove organizers. */
export async function requireBootstrapOwner(event: H3Event): Promise<AdminOwner> {
  const owner = requireOwnerEmail(event)
  const userId = await requireClerkUserId(event)
  const user = await clerkFor(event).users.getUser(userId)
  if (!isBootstrapOwner(owner, user)) {
    throw createError({ statusCode: 403, statusMessage: 'Only the owner can change organizers' })
  }
  return { id: userId, email: owner }
}
