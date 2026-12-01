<script setup lang="ts">
const route = useRoute()

useHead({
  meta: [{ name: 'theme-color', content: '#F6F6F3' }],
})

const sheet = computed(() => {
  const p = route.path
  if (p.startsWith('/makewithmakey/register')) return 'Sprint · Register'
  if (p.startsWith('/makewithmakey/submit')) return 'Sprint · Submit'
  if (p.startsWith('/makewithmakey/map')) return 'Sprint · Maker Map'
  if (p.startsWith('/makewithmakey/passport')) return 'Sprint · Passport'
  if (p.startsWith('/makewithmakey/review')) return 'Sprint · Review'
  if (p.startsWith('/makewithmakey/host')) return 'Sprint · Host Kit'
  if (p.startsWith('/makewithmakey/entry')) return 'Sprint · Entry'
  if (p.startsWith('/makewithmakey/challenges')) return 'Sprint · Challenge'
  return 'Make with Makey'
})
</script>

<template>
  <div class="form-layout maker-app">
    <NuxtRouteAnnouncer />
    <BitsClickSpark selector=".key, .spark" />
    <a href="#sprint-main" class="skip-link">Skip to content</a>
    <SprintSheetBar
      :sheet="sheet"
      :links="[
        { href: '/makewithmakey', label: 'Sprint' },
        { href: '/makewithmakey/register', label: 'Register' },
        { href: '/makewithmakey/submit', label: 'Submit' },
        { href: '/makewithmakey/map', label: 'Map' },
        { href: '/makewithmakey/passport', label: 'Passport' },
        { href: '/makewithmakey/host', label: 'Host kit' },
      ]"
    />
    <main id="sprint-main" tabindex="-1">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.form-layout {
  min-height: 100svh;
  color: var(--pn-ink);
}

#sprint-main:focus {
  outline: none;
}
</style>
