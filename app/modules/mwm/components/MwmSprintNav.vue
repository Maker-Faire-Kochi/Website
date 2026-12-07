<script setup lang="ts">
const links = [
  { to: '/makewithmakey/register', label: 'Register' },
  { to: '/makewithmakey/submit', label: 'Submit' },
  { to: '/makewithmakey/challenges/0', label: 'Challenges' },
  { to: '/makewithmakey/map', label: 'Map' },
  { to: '/makewithmakey/passport', label: 'Passport' },
  { to: '/makewithmakey/host', label: 'Host' },
]
const route = useRoute()
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })
</script>

<template>
  <nav class="mwm-sprint-nav" aria-label="Make with Makey sprint">
    <NuxtLink
      v-for="link in links" :key="link.to" :to="link.to"
      :class="{ 'in-section': link.label === 'Challenges' && route.path.startsWith('/makewithmakey/challenges/') }"
    >{{ link.label }}</NuxtLink>
    <NuxtLink v-if="route.path.startsWith('/makewithmakey/challenges/')" to="/makewithmakey#document">Documentation</NuxtLink>
  </nav>
</template>

<style>
.mwm-sprint-nav { display: flex; flex-wrap: wrap; gap: 0 1rem; }
.mwm-sprint-nav a {
  display: inline-flex; align-items: center; min-height: 2.75rem; color: inherit;
  text-decoration-thickness: 0.0625rem; text-underline-offset: 0.2em;
}
.mwm-sprint-nav a:is(.in-section, [aria-current="page"]) { color: var(--field-blue); text-decoration-thickness: 0.125rem; }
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
