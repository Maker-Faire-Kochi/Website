<script setup lang="ts">
const links = [
  { to: '/makewithmakey/register', label: 'Register' },
  { to: '/makewithmakey/submit', label: 'Submit' },
  { to: '/makewithmakey/challenges/0', label: 'Challenges' },
  { to: '/makewithmakey/guide', label: 'Guide' },
  { to: '/makewithmakey/map', label: 'Map' },
  { to: '/makewithmakey/passport', label: 'Passport' },
  { to: '/makewithmakey/host', label: 'Host' },
]
const route = useRoute()
const onChallenge = computed(() => route.path.startsWith('/makewithmakey/challenges/'))
const nav = useTemplateRef<HTMLElement>('nav')

function revealCurrentLink() {
  const el = nav.value
  const active = el?.querySelector('[aria-current]')
  if (!el || !active || el.scrollWidth <= el.clientWidth) return
  const link = active.getBoundingClientRect()
  const bounds = el.getBoundingClientRect()
  el.scrollLeft += link.left - bounds.left + (link.width - bounds.width) / 2
}

watch(() => route.path, revealCurrentLink, { flush: 'post' })
// Also when the nav starts overflowing later (a rotation, a resize), not only on mount.
let observer: ResizeObserver | undefined
onMounted(() => {
  revealCurrentLink()
  if (typeof ResizeObserver === 'undefined' || !nav.value) return
  observer = new ResizeObserver(revealCurrentLink)
  observer.observe(nav.value)
})
onBeforeUnmount(() => observer?.disconnect())
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })
</script>

<template>
  <div class="mwm-sprint-nav-box">
    <nav ref="nav" class="mwm-sprint-nav" aria-label="Make with Makey sprint">
      <NuxtLink
        v-for="link in links" :key="link.to" :to="link.to"
        v-bind="link.label === 'Challenges' && onChallenge ? { 'aria-current': 'location' } : {}"
      >{{ link.label }}</NuxtLink>
      <NuxtLink v-if="onChallenge" to="/makewithmakey/guide#document">Documentation</NuxtLink>
    </nav>
  </div>
</template>

<style>
.mwm-sprint-nav { display: flex; flex-wrap: wrap; gap: 0 1rem; }
.mwm-sprint-nav a {
  display: inline-flex; align-items: center; min-height: max(44px, 2.75rem); color: inherit;
  text-decoration-thickness: 0.0625rem; text-underline-offset: 0.2em;
}
.mwm-sprint-nav a[aria-current] { color: var(--field-blue); text-decoration-thickness: 0.125rem; }

@media (max-width: 640px) and (pointer: coarse), (max-height: 520px) and (pointer: coarse) {
  .mwm-sprint-nav-box { container: mwm-nav / inline-size; }

  .mwm-sprint-nav a {
    justify-content: center;
    min-width: max(44px, 2.75rem);
  }

  /* When the available width is small relative to the text, keep links in view by wrapping. */
  @container mwm-nav (min-width: 17rem) {
    .mwm-sprint-nav {
      flex-wrap: nowrap;
      overflow-x: auto;
      padding-inline: 0.75rem;
      scroll-padding-inline: 0.75rem;
      scroll-snap-type: x proximity;
      scrollbar-width: none;
      mask-image: linear-gradient(to right, transparent, #000 0.5rem, #000 calc(100% - 0.5rem), transparent);
    }

    .mwm-sprint-nav a {
      flex: none;
      padding-inline: 0.25rem;
      white-space: nowrap;
      scroll-snap-align: start;
    }

    .mwm-sprint-nav a:focus-visible { outline-offset: -0.125rem; }
  }
}

.mwm-sheet .sheet-title { padding-block: clamp(2rem, 5vw, 4.5rem); }
.mwm-sheet .sheet-title .wrap { display: grid; gap: 0.75rem; }
.mwm-sheet .sheet-body { padding-block: clamp(2rem, 5vw, 4rem); }
.mwm-sheet .sheet-body .wrap { display: grid; gap: clamp(1.5rem, 3vw, 3rem); }
.mwm-sheet .hbox { container-type: inline-size; }
.mwm-sheet .hbox > .display { font-size: min(var(--pn-d1), 9cqi); overflow-wrap: anywhere; }
.mwm-sheet .hbox > .display-2 { font-size: min(var(--pn-d2), 9cqi); overflow-wrap: anywhere; }
.mwm-sheet .sheet-columns {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
  align-items: start; gap: clamp(1.5rem, 4vw, 4rem);
}
.mwm-sheet .sheet-ruled { display: grid; gap: 0.75rem; border-top: 0.125rem solid currentColor; padding-top: 1rem; }
.mwm-sheet .sheet-ruled ul { padding-inline-start: 1.25rem; }
.mwm-sheet .sheet-ruled li + li { margin-top: 0.35rem; }
.mwm-sheet .sheet-ruled .key { justify-self: start; }
.mwm-sheet .sheet-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
</style>
