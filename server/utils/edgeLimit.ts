import type { H3Event } from 'h3'
import { rateLimited } from './rateLimit'

interface RateLimiter {
  limit(input: { key: string }): Promise<{ success: boolean }>
}

export async function limited(event: H3Event, key: string, bucket: 'account' | 'public'): Promise<boolean> {
  const env = event.context.cloudflare?.env as { MWM_LIMITER?: RateLimiter, MWM_PUBLIC_LIMITER?: RateLimiter } | undefined
  const binding = bucket === 'account' ? env?.MWM_LIMITER : env?.MWM_PUBLIC_LIMITER
  return binding ? !(await binding.limit({ key })).success : rateLimited(`mwm:${bucket}:${key}`, bucket === 'account' ? 60 : 120, 60_000)
}
