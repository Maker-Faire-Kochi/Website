import type { H3Event } from 'h3'
import { clerkClient } from '@clerk/nuxt/server'
import { useSupabaseService } from './supabase'

export interface SprintAuthContext {
  authUserId: string
  email: string | null
  providers: string[]
  githubLinked: boolean
  githubId: string | null
  githubUsername: string | null
  githubProfileUrl: string | null
}

export function isSprintAuthConfigured(): boolean {
  return Boolean(
    (process.env.NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.CLERK_PUBLISHABLE_KEY) &&
    (process.env.NUXT_CLERK_SECRET_KEY || process.env.CLERK_SECRET_KEY),
  )
}

export function isSprintDbConfigured(): boolean {
  const cfg = useRuntimeConfig()
  return Boolean(cfg.public.supabaseUrl && cfg.supabaseServiceRoleKey)
}

/**
 * Validate the participant's Clerk session server-side.
 * Extracts canonical Clerk `userId` and verified GitHub identity if linked.
 */
export async function getSprintSession(event: H3Event): Promise<SprintAuthContext | null> {
  if (!isSprintAuthConfigured()) return null

  try {
    const auth = event.context.auth?.()
    if (!auth?.userId) return null

    const user = await clerkClient(event).users.getUser(auth.userId)
    const primaryEmail = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress
      ?? user.emailAddresses[0]?.emailAddress
      ?? null

    const externalAccounts = user.externalAccounts ?? []
    const providers = Array.from(new Set(externalAccounts.map(a => a.provider).filter(Boolean)))
    const gh = externalAccounts.find(a => a.provider === 'oauth_github' || a.provider === 'github')
    const githubId = gh?.providerUserId ? String(gh.providerUserId) : null
    const githubUsername = gh?.username?.trim() || null
    const githubProfileUrl = githubUsername ? `https://github.com/${githubUsername}` : null

    return {
      authUserId: user.id,
      email: primaryEmail,
      providers,
      githubLinked: Boolean(gh && githubId && githubUsername),
      githubId,
      githubUsername,
      githubProfileUrl,
    }
  } catch {
    return null
  }
}

export async function requireSprintSession(event: H3Event): Promise<SprintAuthContext> {
  const session = await getSprintSession(event)
  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required. Please sign in with Google or GitHub.' })
  }
  return session
}

export async function requireLinkedGithubSession(event: H3Event): Promise<SprintAuthContext & { githubId: string, githubUsername: string, githubProfileUrl: string }> {
  const session = await requireSprintSession(event)
  if (!session.githubLinked || !session.githubId || !session.githubUsername || !session.githubProfileUrl) {
    throw createError({ statusCode: 403, statusMessage: 'A linked GitHub account is required.' })
  }
  return session as SprintAuthContext & { githubId: string, githubUsername: string, githubProfileUrl: string }
}

/**
 * CSRF & Origin validation for state-changing requests.
 */
export function assertSameOrigin(event: H3Event): void {
  const reqUrl = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  const allowedOrigin = reqUrl.origin
  const configOrigin = (useRuntimeConfig().public.siteUrl as string) || ''
  const origin = getRequestHeader(event, 'origin')
  const referer = getRequestHeader(event, 'referer')

  if (origin) {
    if (origin !== allowedOrigin && (!configOrigin || origin !== configOrigin)) {
      throw createError({ statusCode: 403, statusMessage: 'Forbidden: invalid origin' })
    }
    return
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin
      if (refOrigin === allowedOrigin || (configOrigin && refOrigin === configOrigin)) {
        return
      }
    } catch {
      // fall through
    }
    throw createError({ statusCode: 403, statusMessage: 'Forbidden: invalid referer' })
  }

  throw createError({ statusCode: 403, statusMessage: 'Forbidden: origin header required' })
}

export async function isReviewerUsername(githubUsername: string | null): Promise<boolean> {
  if (!githubUsername) return false
  const normalized = githubUsername.trim().toLowerCase()
  if (!normalized) return false

  const envList = ((useRuntimeConfig().sprintReviewerGithubUsers as string) || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)

  if (envList.includes(normalized)) return true

  if (isSprintDbConfigured()) {
    try {
      const sb = useSupabaseService()
      const { data } = await sb
        .from('sprint_reviewers')
        .select('active')
        .ilike('github_username', normalized)
        .eq('active', true)
        .maybeSingle()
      if (data?.active) return true
    } catch {
      // ignore if table not migrated
    }
  }
  return false
}
