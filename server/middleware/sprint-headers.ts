export default defineEventHandler((event) => {
  const path = event.path || ''
  if (!path.startsWith('/makewithmakey') && !path.startsWith('/api/sprint')) return

  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  setResponseHeader(event, 'Referrer-Policy', 'strict-origin-when-cross-origin')
  setResponseHeader(
    event,
    'Content-Security-Policy-Report-Only',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev https://www.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://img.clerk.com https://avatars.githubusercontent.com; connect-src 'self' https://*.clerk.accounts.dev https://clerk-telemetry.com https://*.supabase.co https://www.clarity.ms; frame-src 'self' https://*.clerk.accounts.dev https://accounts.google.com; frame-ancestors 'none';",
  )
})
