import { computed, defineAsyncComponent, defineComponent, h, onMounted, ref, Transition, watch } from 'vue'
import type { useClerk } from '@clerk/vue'

// Only the sprint: on /admin the login card legitimately links to /admin/sign-up and back.
const SIGN_IN_PAGES = ['/makewithmakey/register']

export type ClerkInstance = NonNullable<ReturnType<typeof useClerk>['value']>

let clerkPromise: Promise<ClerkInstance | null> | null = null
let clerk: ReturnType<typeof useClerk> | undefined

/**
 * Install @clerk/vue on first use instead of at app start. @clerk/nuxt's global
 * plugin is dropped in nuxt.config (`app:resolve`), so clerk-js and its UI are
 * fetched only when an admin page or the Make with Makey account flow asks for them.
 */
export function useClerkLazy() {
  const nuxtApp = useNuxtApp()
  const router = useRouter()
  const cfg = (useRuntimeConfig().public.clerk ?? {}) as Record<string, unknown>
  const configured = !!cfg.publishableKey

  // Clerk can finish its post-sign-in redirect late, back to the page that holds the sign-in
  // card (its fallback URL). Once the visitor has moved on (register -> submit), that would drag
  // them back, so a redirect to a sign-in page they have already left is dropped.
  function follow(to: string): boolean {
    const target = new URL(to, window.location.origin).pathname
    return !SIGN_IN_PAGES.includes(target) || router.currentRoute.value.path === target
  }

  function load(): Promise<ClerkInstance | null> {
    if (import.meta.server || !configured) return Promise.resolve(null)
    if (clerkPromise) return clerkPromise

    clerkPromise = (async () => {
      if (!clerk) {
        const { clerkPlugin, useClerk } = await import('@clerk/vue')
        // Same options @clerk/nuxt's own plugin passes.
        nuxtApp.vueApp.use(clerkPlugin, {
          ...cfg,
          __internal_clerkJSUrl: cfg.jsUrl,
          __internal_clerkUIUrl: cfg.uiUrl,
          __internal_clerkJSVersion: cfg.clerkJSVersion,
          __internal_clerkUIVersion: cfg.clerkUIVersion,
          sdkMetadata: { name: '@clerk/nuxt', version: '3.1.27', environment: process.env.NODE_ENV },
          routerPush: (to: string) => follow(to) ? router.push(to) : Promise.resolve(),
          routerReplace: (to: string) => follow(to) ? router.replace(to) : Promise.resolve(),
        } as never)
        clerk = nuxtApp.vueApp.runWithContext(useClerk)
      }
      const installed = clerk
      if (installed.value?.loaded) return installed.value
      // Clerk can finish loading in the background after this wait has timed out.
      return new Promise<ClerkInstance | null>((resolve) => {
        const timer = setTimeout(() => {
          stop()
          resolve(null)
        }, 20_000)
        const stop = watch(installed, (instance) => {
          if (!instance?.loaded) return
          clearTimeout(timer)
          stop()
          resolve(instance)
        })
      })
    })().catch(() => null).then((instance) => {
      if (!instance) clerkPromise = null
      return instance
    })
    return clerkPromise
  }

  return { configured, load }
}

const ClerkSkeleton = defineAsyncComponent(() => import('../components/LoadingSkeleton.vue').then(module => module.default))

/**
 * Mount around a Clerk SignIn or SignUp slot after sign-in is requested.
 * The slot is created after the plugin loads, then revealed when Clerk paints its card.
 */
export const ClerkLoadingCard = defineComponent({
  name: 'ClerkLoadingCard',
  props: {
    label: { type: String, default: 'sign-in' },
    height: { type: Number, default: 18 },
  },
  setup(props, { slots }) {
    const { configured, load } = useClerkLazy()
    const { state: motion } = useMotion()
    const host = ref<HTMLElement | null>(null)
    const sdkReady = ref(false)
    const cardReady = ref(false)
    const failed = ref(false)
    const retrying = ref(false)
    const busy = computed(() => configured && (retrying.value || (!failed.value && !cardReady.value)))

    async function start(retry = false) {
      if (!configured || retrying.value) return
      retrying.value = retry
      // The Vue plugin installs once. Reload to restart its script request after a failure.
      if (retry && clerk && !clerk.value?.loaded) {
        window.location.reload()
        return
      }
      sdkReady.value = !!await load()
      failed.value = !sdkReady.value
      retrying.value = false
    }

    onMounted(() => start())
    watch(host, (node, _, onCleanup) => {
      if (!node) return
      const check = () => {
        if (!node.querySelector('button, input, a[href]')) return
        cardReady.value = true
        observer.disconnect()
        clearTimeout(timeout)
      }
      const observer = new MutationObserver(check)
      observer.observe(node, { childList: true, subtree: true })
      const timeout = setTimeout(() => {
        sdkReady.value = false
        failed.value = true
      }, 20_000)
      onCleanup(() => {
        observer.disconnect()
        clearTimeout(timeout)
      })
      check()
    }, { flush: 'post' })

    return () => configured && h('div', { class: 'clerk-load-frame', style: { '--clerk-load-height': `${props.height}rem` } }, [
      h('p', { class: 'visually-hidden', role: 'status' }, busy.value ? `Loading ${props.label}…` : ''),
      h('div', { class: 'clerk-load-card', 'aria-busy': busy.value }, [
        h(Transition, { name: 'clerk-load', css: motion.value === 'running' }, () => busy.value && !failed.value
          ? h('div', { class: 'clerk-load-skeleton', 'aria-hidden': 'true' }, [
              h(ClerkSkeleton, { shape: 'block', height: 2.75 }),
              h(ClerkSkeleton, { width: 5, height: 1.25 }),
              h(ClerkSkeleton, { shape: 'block', height: 2.75 }),
              h(ClerkSkeleton, { shape: 'block', height: 2.75 }),
              h(ClerkSkeleton, { width: 12, height: 1.25 }),
            ])
          : null),
        sdkReady.value && h('div', {
          ref: host, class: 'clerk-load-form', 'data-ready': cardReady.value, inert: !cardReady.value,
        }, slots.default?.()),
        failed.value && h('div', { class: 'clerk-load-error' }, [
          h('p', { role: 'alert' }, 'The sign-in service did not load. Check your connection and try again.'),
          h('button', {
            type: 'button', class: 'key key-red request-key',
            'aria-busy': retrying.value, disabled: retrying.value, onClick: () => start(true),
          }, 'Retry'),
        ]),
      ]),
    ])
  },
})

/** Clerk's cards (sign in, sign up) in the sheet's language: square, ink rules, Inter, red action. */
export const clerkAppearance = {
  variables: {
    colorPrimary: '#C4121A',
    colorForeground: '#222222',
    colorMutedForeground: '#555555',
    colorBackground: '#F6F6F3',
    colorInput: '#F6F6F3',
    colorInputForeground: '#222222',
    colorDanger: '#C4121A',
    fontFamily: "'Inter', system-ui, sans-serif",
    borderRadius: '0',
  },
  elements: {
    rootBox: { width: '100%' },
    cardBox: { width: '100%', boxShadow: 'none', border: 'none' },
    card: { boxShadow: 'none', border: 'none', padding: '0', background: 'transparent' },
    header: { display: 'none' },
    footer: { background: 'transparent' },
    formFieldInput: { border: '1px solid #222222', minHeight: '44px', fontSize: 'max(16px, 1rem)' },
    formButtonPrimary: { minHeight: '44px' },
    socialButtonsBlockButton: { minHeight: '44px' },
    formFieldInputShowPasswordButton: { minWidth: '44px', minHeight: '44px' },
  },
}
