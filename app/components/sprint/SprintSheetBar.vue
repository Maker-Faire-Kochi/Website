<script setup lang="ts">
const props = defineProps<{
  sheet: string
  links: { href: string, label: string }[]
}>()

const route = useRoute()
const menuOpen = ref(false)

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) {
    menuOpen.value = false
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <header class="sheet-bar">
    <a href="/" class="sheet-brand">
      <picture>
        <source srcset="/img/logo/mf-kochi-long@2x.webp 2x, /img/logo/mf-kochi-long.webp 1x" type="image/webp" />
        <img
          src="/img/logo/mf-kochi-long.png"
          width="193"
          height="32"
          class="sheet-logo"
          alt="Maker Faire Kochi"
          decoding="async"
        />
      </picture>
    </a>
    <span class="sheet-name">{{ props.sheet }}</span>

    <nav class="sheet-nav" :aria-label="props.sheet">
      <NuxtLink
        v-for="l in props.links"
        :key="l.href + l.label"
        :to="l.href"
        class="sheet-link"
      >{{ l.label }}</NuxtLink>
    </nav>

    <button
      type="button"
      class="hamburger-btn"
      :class="{ 'is-open': menuOpen }"
      :aria-expanded="menuOpen"
      aria-controls="sprint-mobile-menu"
      :aria-label="menuOpen ? 'Close navigation menu' : 'Open navigation menu'"
      @click="menuOpen = !menuOpen"
    >
      <span class="hb-line hb-top" aria-hidden="true" />
      <span class="hb-line hb-mid" aria-hidden="true" />
      <span class="hb-line hb-bot" aria-hidden="true" />
    </button>

    <div
      id="sprint-mobile-menu"
      class="mobile-drawer"
      :class="{ 'is-open': menuOpen }"
      :aria-hidden="!menuOpen"
    >
      <div class="mobile-drawer-inner">
        <nav class="mobile-nav" :aria-label="`${props.sheet} mobile`">
          <NuxtLink
            v-for="l in props.links"
            :key="`m-${l.href}`"
            :to="l.href"
            class="mobile-link"
            :tabindex="menuOpen ? 0 : -1"
            @click="menuOpen = false"
          >
            {{ l.label }}
          </NuxtLink>
        </nav>
      </div>
    </div>
  </header>
</template>

<style scoped>
.sheet-bar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 1.5rem;
  height: var(--sheet-bar-h, 64px);
  padding: 0 var(--pn-gutter, 1.5rem);
  background: var(--pn-enamel);
  border-bottom: 1px solid var(--pn-ink);
  font-family: var(--font-readout);
}

.sheet-brand {
  display: block;
  line-height: 0;
}

.sheet-logo {
  display: block;
  width: auto;
  height: 32px;
}

.sheet-name {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--pn-label);
}

.sheet-name::before {
  content: '';
  flex: none;
  width: 1px;
  height: 24px;
  background: var(--pn-ink);
}

.sheet-nav {
  display: flex;
  align-self: stretch;
  gap: 0.25rem;
}

.sheet-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 0 0.75rem;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  text-decoration: none;
  color: var(--pn-ink);
}

.sheet-link.router-link-active::after {
  content: '';
  position: absolute;
  left: 0.75rem;
  right: 0.75rem;
  bottom: 0;
  height: 3px;
  background: var(--color-cyan-text);
}

/* Mobile hamburger button */
.hamburger-btn {
  display: none;
  position: relative;
  width: 44px;
  height: 44px;
  padding: 0;
  background: transparent;
  border: 2px solid var(--pn-ink);
  cursor: pointer;
  align-items: center;
  justify-content: center;
}

.hb-line {
  position: absolute;
  width: 20px;
  height: 2px;
  background: var(--pn-ink);
  transition: transform 240ms var(--ease-out), opacity 180ms ease;
}

.hb-top { transform: translateY(-6px); }
.hb-mid { transform: translateY(0); }
.hb-bot { transform: translateY(6px); }

.hamburger-btn.is-open .hb-top {
  transform: translateY(0) rotate(45deg);
}

.hamburger-btn.is-open .hb-mid {
  opacity: 0;
}

.hamburger-btn.is-open .hb-bot {
  transform: translateY(0) rotate(-45deg);
}

/* Smooth slide-down / slide-up drawer */
.mobile-drawer {
  display: none;
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: var(--pn-enamel);
  border-bottom: 2px solid var(--pn-ink);
  box-shadow: var(--shadow-soft-lg);
  grid-template-rows: 0fr;
  opacity: 0;
  transform: translateY(-8px);
  pointer-events: none;
  transition:
    grid-template-rows 260ms var(--ease-out),
    opacity 200ms ease,
    transform 260ms var(--ease-out);
}

.mobile-drawer.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}

.mobile-drawer-inner {
  overflow: hidden;
}

.mobile-nav {
  display: grid;
  padding: 0.5rem 1.25rem 1rem;
}

.mobile-link {
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--color-hairline);
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  text-decoration: none;
  color: var(--pn-ink);
}

.mobile-link:last-child {
  border-bottom: 0;
}

.mobile-link.router-link-active {
  color: var(--field-blue);
}

@media (max-width: 820px) {
  .sheet-bar {
    padding: 0 1rem;
    column-gap: 0.75rem;
  }

  .sheet-name {
    display: none;
  }

  .sheet-nav {
    display: none;
  }

  .hamburger-btn {
    display: inline-flex;
    justify-self: end;
    grid-column: 3;
  }

  .mobile-drawer {
    display: grid;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hb-line,
  .mobile-drawer {
    transition: none;
  }
}
</style>
