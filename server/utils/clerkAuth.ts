import type { H3Event } from 'h3'
import { clerkClient } from '@clerk/nuxt/server'

export type ClerkUser = Awaited<ReturnType<ReturnType<typeof clerkClient>['users']['getUser']>>

/** Origins allowed to have minted the session token (its `azp` claim). */
export function authorizedParties(event: H3Event): string[] {
  const parties = [String(useRuntimeConfig(event).public.siteUrl || '')]
  if (import.meta.dev) parties.push('http://localhost:3000', 'http://127.0.0.1:3000')
  return parties.filter(Boolean)
}

export function clerkFor(event: H3Event) {
  // @clerk/nuxt bundles its own h3 typings; the event is the same object.
  return clerkClient(event as unknown as Parameters<typeof clerkClient>[0])
}

/** Clerk's global server middleware is off (`clerk.skipServerMiddleware`). */
export async function optionalClerkUserId(event: H3Event): Promise<string | null> {
  const config = useRuntimeConfig(event)
  if (!config.clerk?.secretKey || !config.public.clerk?.publishableKey) {
    throw createError({ statusCode: 503, statusMessage: 'Clerk sign-in is not configured' })
  }
  const headers = new Headers(getRequestHeaders(event) as HeadersInit)
  headers.delete('x-forwarded-host')
  const state = await clerkFor(event).authenticateRequest(
    new Request(getRequestURL(event), { method: event.method, headers }),
    { acceptsToken: 'session_token', authorizedParties: authorizedParties(event) },
  )
  return state.isAuthenticated ? state.toAuth().userId || null : null
}

export async function requireClerkUserId(event: H3Event): Promise<string> {
  const userId = await optionalClerkUserId(event)
  if (!userId) throw createError({ statusCode: 401, statusMessage: 'Sign in required' })
  return userId
}

/** The user's verified email: the primary one if verified, else the first verified one. '' if none. */
export function verifiedEmail(user: ClerkUser): string {
  const verified = user.emailAddresses.filter((e) => e.verification?.status === 'verified')
  const pick = verified.find((e) => e.id === user.primaryEmailAddressId) ?? verified[0]
  return pick ? pick.emailAddress.trim().toLowerCase() : ''
}

export function clerkUserName(user: ClerkUser): string {
  return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || ''
}

export async function requireClerkUser(event: H3Event) {
  const userId = await requireClerkUserId(event)
  const user = await clerkFor(event).users.getUser(userId)
  const email = verifiedEmail(user)
  if (!email) throw createError({ statusCode: 403, statusMessage: 'A verified email is required' })
  return { userId, email, firstName: user.firstName, lastName: user.lastName, name: clerkUserName(user) }
}

/** Cookie-authenticated writes must come from an allowed origin. */
export function assertSameOrigin(event: H3Event): void {
  const origin = getRequestHeader(event, 'origin')
  if (!origin || !authorizedParties(event).includes(origin)) {
    throw createError({ statusCode: 403, statusMessage: 'Origin not allowed' })
  }
}
