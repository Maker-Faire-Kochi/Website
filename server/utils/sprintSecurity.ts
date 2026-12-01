import type { H3Event } from 'h3'
import { useSupabaseAnon, useSupabaseService } from './supabase'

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
  const cfg = useRuntimeConfig()
  return Boolean(cfg.public.supabaseUrl && cfg.public.supabaseAnonKey)
}

export function isSprintDbConfigured(): boolean {
  const cfg = useRuntimeConfig()
  return Boolean(cfg.public.supabaseUrl && cfg.supabaseServiceRoleKey)
}

function extractBearerToken(event: H3Event): string | null {
  const authHeader = getRequestHeader(event, 'authorization') || ''
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null
  const token = authHeader.slice(7).trim()
  return token || null
}

/**
 * Validate the participant's Supabase Auth JWT server-side.
 * Extracts canonical `auth.users.id` and verified GitHub identity if linked.
 */
export async function getSprintSession(event: H3Event): Promise<SprintAuthContext | null> {
  if (!isSprintAuthConfigured()) return null
  const token = extractBearerToken(event)
  if (!token) return null

  try {
    const supabase = useSupabaseAnon()
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data.user) return null

    const user = data.user
    const identities = user.identities ?? []
    const providers = Array.from(new Set(identities.map(i => i.provider).filter(Boolean)))

    const gh = identities.find(i => i.provider === 'github')
    const ghData = (gh?.identity_data ?? {}) as Record<string, unknown>
    const rawGhId = ghData.provider_id ?? ghData.sub ?? gh?.id ?? null
    const rawGhUser = ghData.user_name ?? ghData.preferred_username ?? null

    const githubId = rawGhId != null ? String(rawGhId) : null
    const githubUsername = typeof rawGhUser === 'string' && rawGhUser.trim() ? rawGhUser.trim() : null
    const githubProfileUrl = githubUsername ? `https://github.com/${githubUsername}` : null

    return {
      authUserId: user.id,
      email: user.email ?? null,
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
