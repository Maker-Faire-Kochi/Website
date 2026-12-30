import { EVENT, SITE_ORIGIN } from './shared/faire'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],

  /**
   * Clerk guards the owner-only /admin. It must cost the public pages nothing:
   * no server middleware (requireConfiguredOwner authenticates /api/admin/** itself)
   * and no global client plugin (the `app:resolve` hook below drops it;
   * useClerkLazy installs @clerk/vue on demand for admin and Make with Makey).
   */
  modules: ['@clerk/nuxt'],
  clerk: {
    skipServerMiddleware: true,
    publishableKey: process.env.NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '',
    signInUrl: '/admin/login',
    afterSignOutUrl: '/admin/login',
  },

  // The hero scene is a server component: ~400KB of SVG path data that must be
  // sent once in the SSR HTML and never again in the client bundle.
  experimental: { componentIslands: true },

  hooks: {
    /** Drop @clerk/nuxt's global plugin: it would fetch clerk-js on every page. */
    'app:resolve'(app) {
      app.plugins = app.plugins.filter(p => !/@clerk[\\/]nuxt[\\/].*runtime[\\/]plugin/.test(p.src))
    },
    /**
     * No prefetch hints for three.js or any scene chunk. SceneSlot imports them
     * only when a slot nears the viewport AND motion, Save-Data and WebGL allow
     * it; an idle-time <link rel=prefetch> would still download ~150 KB for
     * exactly the visitors (Save-Data, reduced motion) who will never run it.
     */
    'build:manifest'(manifest) {
      // Keys are relative to app/ ("three/core/stage.ts"); three.js itself lands
      // in a shared chunk ("_abc123.js") those entries import. Clearing prefetch
      // on everything they reach is safe: it only drops idle-time hints, and a
      // chunk the page needs up front is still modulepreloaded.
      const seen = new Set<string>()
      const off = (key: string) => {
        const chunk = manifest[key]
        if (!chunk || seen.has(key)) return
        seen.add(key)
        chunk.prefetch = false
        chunk.imports?.forEach(off)
      }
      // Firebase and Clerk also wait for consent or sign-in intent.
      Object.keys(manifest).filter(k => /^(app\/)?three\/|(^|\/)node_modules\/(firebase|@clerk)\//.test(k)).forEach(off)
      // The sprint landing's pictures load as they near the screen; a hint would fetch all of them, for both screen sizes.
      for (const k in manifest) if (manifest[k]!.resourceType === 'image') manifest[k]!.prefetch = false
    },
  },

  /**
   * Dev only: Nitro's cloudflare-dev preset gives `npm run dev` the wrangler.jsonc
   * bindings (a local D1 under .wrangler/state). Production builds keep Nitro's
   * auto-detection (Workers Builds), so `node .output/server/index.mjs` still works.
   */
  $development: {
    nitro: { preset: 'cloudflare_module' },
  },

  /**
   * Admin is owner-only. SPA mode so the lock middleware always runs in
   * the browser before any dashboard HTML is painted (no SSR leak of shell).
   */
  routeRules: {
    // makerfaire.in/register and /join: short links to the Faire's registration page (302, so it can move).
    '/register': { redirect: { to: EVENT.registerUrl, statusCode: 302 } },
    '/join': { redirect: { to: EVENT.registerUrl, statusCode: 302 } },
    // makerfaire.in/cfp: short link to the call for proposals form (302, so the form can change).
    '/cfp': { redirect: { to: 'https://tally.so/r/xVp5av', statusCode: 302 } },
    '/admin': { ssr: false, headers: { 'X-Robots-Tag': 'noindex' } },
    '/admin/**': { ssr: false, headers: { 'X-Robots-Tag': 'noindex' } },
    '/lab/**': { headers: { 'X-Robots-Tag': 'noindex' } },
    '/makewithmakey/passport': { headers: { 'X-Robots-Tag': 'noindex' } },
    '/makewithmakey/review': { headers: { 'X-Robots-Tag': 'noindex' } },
    // sitemap.xml, robots.txt and llms*.txt are server routes (server/routes/), not prerendered: the
    // sitemap reads published builds from D1 at request time.
  },

  runtimeConfig: {
    /** When this build was made: the sitemap's <lastmod> for the static pages (server-only). */
    siteBuiltAt: new Date().toISOString(),
    githubToken: process.env.NUXT_GITHUB_TOKEN || '',
    /** Server-only Clerk secret (the module reads `clerk.secretKey`). */
    clerk: { secretKey: process.env.NUXT_CLERK_SECRET_KEY || '' },
    /**
     * The one account allowed into /admin. Server-only on purpose: anything
     * under `public` is serialized into the HTML of every page, homepage included.
     */
    adminOwnerEmail: process.env.NUXT_ADMIN_OWNER_EMAIL || '',
    /**
     * Confirmation mail via Brevo HTTP API (not SMTP — Workers cannot open
     * SMTP sockets). Leave the key empty to skip sending.
     */
    brevoApiKey: process.env.NUXT_BREVO_API_KEY || '',
    mailFrom: process.env.NUXT_MAIL_FROM || '',
    mailReplyTo: process.env.NUXT_MAIL_REPLY_TO || '',
    /** Make with Makey Google Form mirrors (D1 is the record). Empty skips the mirror. */
    mwmRegisterGformAction: process.env.NUXT_MWM_REGISTER_GFORM_ACTION || '',
    mwmSubmitGformAction: process.env.NUXT_MWM_SUBMIT_GFORM_ACTION || '',
    /** R2 (S3 API) for proof videos. All four set, or uploads answer 503. */
    r2AccountId: process.env.NUXT_R2_ACCOUNT_ID || '',
    r2AccessKeyId: process.env.NUXT_R2_ACCESS_KEY_ID || '',
    r2SecretAccessKey: process.env.NUXT_R2_SECRET_ACCESS_KEY || '',
    r2Bucket: process.env.NUXT_R2_BUCKET || '',
    public: {
      /** Make with Makey links. `uploads` turns on the proof-video upload (needs the R2 config). */
      mwm: {
        accounts: process.env.NUXT_PUBLIC_MWM_ACCOUNTS === 'true',
        registerUrl: process.env.NUXT_PUBLIC_MWM_REGISTER_URL || '',
        repoUrl: process.env.NUXT_PUBLIC_MWM_REPO_URL || '',
        templateUrl: process.env.NUXT_PUBLIC_MWM_TEMPLATE_URL || '',
        chatUrl: process.env.NUXT_PUBLIC_MWM_CHAT_URL || '',
        uploads: process.env.NUXT_PUBLIC_MWM_UPLOADS === 'true',
      },
      /**
       * Firebase web app (Analytics + Performance), loaded only after consent.
       * Without apiKey, appId, measurementId and projectId: no banner, no Firebase.
       */
      firebase: {
        apiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || '',
        authDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
        projectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
        appId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID || '',
        measurementId: process.env.NUXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '',
        messagingSenderId: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
        storageBucket: process.env.NUXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
      },
      /** Cloudflare Web Analytics beacon token (cookie-free). Empty = no beacon. */
      cfBeaconToken: process.env.NUXT_PUBLIC_CF_BEACON_TOKEN || '',
      /** Read at build time too, for Cloudflare builds with build-only variables. */
      clarityProjectId: process.env.NUXT_PUBLIC_CLARITY_PROJECT_ID || '',
      /** Public origin used by Clerk to validate authorized parties. */
      siteUrl:
        process.env.NUXT_PUBLIC_SITE_URL ||
        process.env.URL ||
        process.env.CF_PAGES_URL ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
        SITE_ORIGIN,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en-IN' },
      title: EVENT.name,
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#F6F6F3' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Maker Faire Kochi' },
        { property: 'og:locale', content: 'en_IN' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        // The Google Fonts stylesheet itself is added by server/plugins/fonts.ts,
        // outside unhead, so it can load without blocking render.
        { rel: 'apple-touch-icon', href: '/img/logo/apple-touch-icon.png' },
        // Browsers still request /favicon.ico even when a PNG is declared, so that
        // file has to be the Kochi mark. The previous ico was the Nuxt starter.
        { rel: 'icon', type: 'image/png', href: '/favicon-32.png', sizes: '32x32' },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: '/img/logo/mf-kochi-square-512.png', sizes: '512x512' }
      ]
    }
  }
})
