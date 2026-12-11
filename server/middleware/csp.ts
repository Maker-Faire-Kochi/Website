function clerkFrontendOrigin(publishableKey: string): string | undefined {
  const encoded = /^pk_(?:test|live)_(.+)$/.exec(publishableKey)?.[1]
  if (!encoded) return

  try {
    const host = atob(encoded).replace(/\$$/, '')
    if (host.includes('.') && /^[a-z0-9.-]+$/i.test(host)) return `https://${host}`
  } catch {
    // An unset or malformed key has no Clerk source to add to the policy.
  }
}

let hookRegistered = false

export default defineEventHandler(() => {
  if (hookRegistered) return

  // Middleware runs before the renderer assigns the response's content type.
  useNitroApp().hooks.hook('beforeResponse', (event, response) => {
    const errorUrl = event.path.startsWith('/__nuxt_error?') ? getQuery(event).url : undefined
    const path = typeof errorUrl === 'string' ? errorUrl : event.path
    if (/^\/(?:api|_nuxt)(?:[/?]|$)/.test(path)) return

    const contentType = response.body instanceof Response
      ? response.body.headers.get('content-type')
      : getResponseHeader(event, 'content-type')
    if (typeof contentType !== 'string' || !/^text\/html(?:\s*;|$)/i.test(contentType)) return

    const config = useRuntimeConfig(event)
    const clerkOrigin = clerkFrontendOrigin(config.public.clerk.publishableKey)
    const clerk = clerkOrigin ? [clerkOrigin] : []
    const accountId = config.r2AccountId
    const r2 = accountId && /^[a-z0-9-]+$/i.test(accountId)
      ? [`https://${accountId}.r2.cloudflarestorage.com`]
      : []

    const directives = [
      ['default-src', "'self'"],
      [
        'script-src', "'self'", "'unsafe-inline'", ...clerk, 'https://challenges.cloudflare.com',
        'https://www.clarity.ms', 'https://static.cloudflareinsights.com', 'https://www.googletagmanager.com',
        ...(import.meta.dev ? ["'unsafe-eval'"] : []),
      ],
      ['style-src', "'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      ['font-src', "'self'", 'data:', 'https://fonts.gstatic.com'],
      [
        'img-src', "'self'", 'data:', 'blob:', 'https://img.clerk.com', ...clerk,
        'https://*.clarity.ms', 'https://www.google-analytics.com', ...r2,
      ],
      [
        'connect-src', "'self'", ...clerk, 'https://clerk-telemetry.com', 'https://*.clarity.ms',
        'https://cloudflareinsights.com', 'https://*.googleapis.com', 'https://*.google-analytics.com',
        'https://*.analytics.google.com', 'https://firebaseinstallations.googleapis.com', ...r2,
        ...(import.meta.dev ? ['ws:', 'http://localhost:*'] : []),
      ],
      ['frame-src', "'self'", ...clerk, 'https://challenges.cloudflare.com', 'https://accounts.google.com'],
      ['worker-src', "'self'", 'blob:'],
      ['frame-ancestors', "'none'"],
      ['base-uri', "'self'"],
      ['form-action', "'self'", ...clerk, 'https://accounts.google.com'],
      ['object-src', "'none'"],
      ['report-uri', '/api/csp-report'],
    ]

    // Switch this header name to Content-Security-Policy to enforce the policy.
    setResponseHeader(event, 'Content-Security-Policy-Report-Only', directives.map(parts => parts.join(' ')).join('; '))
  })

  hookRegistered = true
})
