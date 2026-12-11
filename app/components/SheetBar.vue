<script setup lang="ts">
/**
 * The top bar of the inner sheets (forms, admin): one ink hairline under a
 * strip of paper, the real Maker Faire Kochi lockup on the left (its own
 * plaque and frame, never retypeset), the sheet's name, and the page links.
 * The current link carries a cyan bar -- cyan as "selected". It is a state
 * indicator, so it uses the 3:1-safe cyan (--color-cyan-text), not #00AEEF.
 */
defineProps<{
  sheet: string
  /** `wide`: shown only over 900px (a secondary link that would crowd the logo on a tablet). */
  links: { href: string, label: string, wide?: boolean }[]
  wrapNav?: boolean
  actionLabel?: string
}>()
defineEmits<{ action: [] }>()

const accountHeader = useTemplateRef<HTMLElement>('accountHeader')
watch(accountHeader, (header, _, onCleanup) => {
  const layout = header?.closest<HTMLElement>('.form-layout')
  if (!header || !layout || typeof ResizeObserver === 'undefined') return

  const measure = () => {
    layout.style.setProperty('--sheet-bar-h', `${header.getBoundingClientRect().height}px`)
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(header, { box: 'border-box' })
  onCleanup(() => {
    observer.disconnect()
    layout.style.removeProperty('--sheet-bar-h')
  })
}, { flush: 'post' })
</script>

<template>
  <header :ref="$slots.account ? 'accountHeader' : 'plainHeader'" class="sheet-bar" :class="{ 'has-account': $slots.account, 'wrap-nav': wrapNav }">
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
    <span class="sheet-name">{{ sheet }}</span>
    <nav class="sheet-nav" :aria-label="sheet">
      <NuxtLink
        v-for="l in links"
        :key="l.href + l.label"
        :to="l.href"
        class="sheet-link"
        :class="{ 'is-home': l.href === '/', 'is-wide': l.wide }"
      >{{ l.label }}</NuxtLink>
      <button v-if="actionLabel" type="button" class="sheet-link sheet-action" @click="$emit('action')">
        {{ actionLabel }}
      </button>
    </nav>
    <slot name="account" />
  </header>
</template>

<style scoped>
.sheet-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 1.5rem;
  height: var(--sheet-bar-h, 64px);
  padding: 0 var(--pn-gutter);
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

/* The sheet's name, set off from the lockup by a short hairline. */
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
  padding: 0 0.85rem;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-decoration: none;
  color: var(--pn-ink);
}

.sheet-action {
  border: 0;
  background: transparent;
  cursor: pointer;
}

/* The bar under a link sits on the header's own hairline. */
.sheet-link::after {
  content: '';
  position: absolute;
  left: 0.85rem;
  right: 0.85rem;
  bottom: -1px;
  height: 3px;
  background: transparent;
  transition: background-color 160ms var(--ease-out);
}

.sheet-link:hover::after {
  background: var(--pn-ink);
}

.sheet-link.router-link-exact-active::after {
  background: var(--color-cyan-text);
}

.sheet-link:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: -6px;
  border-radius: 0;
}

@media (max-width: 900px) {
  .sheet-bar {
    padding: 0 1rem;
    column-gap: 1rem;
  }
}

@media (max-width: 640px) {
  .sheet-bar {
    --sheet-bar-h: 56px;
    grid-template-columns: auto minmax(0, 1fr);
  }

  .sheet-name {
    display: none;
  }

  .sheet-logo {
    height: 24px;
  }

  .sheet-nav {
    justify-self: end;
    gap: 0;
  }

  .sheet-link {
    padding: 0 0.5rem;
    font-size: 0.75rem;
    letter-spacing: 0.03em;
  }

  .sheet-link::after {
    left: 0.5rem;
    right: 0.5rem;
  }
}

/* The admin bar carries five links: below 900px they take their own row under the logo. */
@media (max-width: 900px) {
  .sheet-bar.wrap-nav {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    padding-block: 0.625rem 0.25rem;
    row-gap: 0.25rem;
  }

  .wrap-nav .sheet-brand { justify-self: start; }
  .wrap-nav .sheet-nav { justify-self: stretch; flex-wrap: wrap; }
  .wrap-nav .sheet-link { min-height: 2.25rem; }
}

@media (max-width: 900px) {
  .sheet-link.is-wide { display: none; }
}

/* A phone has no room for the logo and three links: the logo is already the
   way home. */
@media (max-width: 430px) {
  .sheet-link.is-home {
    display: none;
  }
}

.sheet-bar.has-account {
  grid-template-columns: auto minmax(0, 1fr) auto minmax(9rem, 16rem);
  height: auto;
  min-height: 4rem;
}

@media (max-width: 68rem) {
  .sheet-bar.has-account {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-rows: minmax(0, 1fr) minmax(2.75rem, auto);
    min-height: 6.75rem;
  }

  .has-account :slotted(.account-strip) { grid-column: 1 / -1; }
}

@media (max-width: 48rem) {
  .sheet-bar.has-account { grid-template-columns: auto minmax(0, 1fr); }
  .has-account .sheet-name { display: none; }
  .has-account .sheet-nav { justify-self: end; }
}

@media (max-width: 640px), (max-height: 520px) and (pointer: coarse) {
  .sheet-bar.has-account {
    grid-template-columns: minmax(44px, 1fr) auto;
    grid-template-rows: auto;
    min-height: 3.5rem;
    column-gap: 0.75rem;
  }

  .has-account :is(.sheet-name, .sheet-nav) { display: none; }
  .has-account :slotted(.account-strip) { grid-column: auto; }
  .has-account .sheet-brand {
    display: flex;
    align-items: center;
    justify-self: start;
    max-width: 100%;
    min-width: 44px;
    min-height: max(44px, 2.75rem);
  }

  .has-account .sheet-brand picture { min-width: 0; }
  .has-account .sheet-logo { width: auto; height: auto; max-width: 100%; max-height: 1.5rem; }
}

@media (prefers-reduced-motion: reduce) {
  .sheet-link::after {
    transition: none;
  }
}
</style>
