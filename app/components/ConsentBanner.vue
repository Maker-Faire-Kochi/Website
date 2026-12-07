<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useConsent } from '~/composables/useAnalytics'

/**
 * The one consent ask: a small paper panel fixed to the foot of the screen
 * (above the nav rail where there is one). Fixed, so it shifts no layout;
 * it never takes focus. A spacer of its own height closes the page, so the
 * last thing on a page (a form's submit key) can always scroll clear of it.
 */
const { decide } = useConsent()
const panel = ref<HTMLElement | null>(null)
const spacer = ref(0)
let ro: ResizeObserver | null = null

onMounted(() => {
  ro = new ResizeObserver(() => {
    spacer.value = Math.ceil(panel.value?.getBoundingClientRect().height ?? 0) + 16
  })
  if (panel.value) ro.observe(panel.value)
})
onBeforeUnmount(() => ro?.disconnect())
</script>

<template>
  <div class="mfk-consent-spacer" :style="{ height: `${spacer}px` }" aria-hidden="true" />
  <section ref="panel" class="mfk-consent" aria-label="Analytics cookies">
    <p class="mfk-consent-text">
      <strong>Count this visit?</strong>
      Yes lets Google Analytics and Firebase set cookies to measure pages, form steps and speed.
      Never your name or what you type; no ads.
    </p>
    <div class="mfk-consent-keys">
      <button type="button" class="key mfk-consent-key" @click="decide('denied')">No thanks</button>
      <button type="button" class="key key-red mfk-consent-key" @click="decide('granted')">Accept</button>
    </div>
  </section>
</template>

<!-- Unscoped: the rail check needs html:has(), which a scoped :global() would cut short. -->
<style>
.mfk-consent {
  position: fixed;
  left: 50%;
  bottom: calc(0.5rem + env(safe-area-inset-bottom));
  z-index: 130;
  display: flex;
  align-items: center;
  gap: 0.75rem 1.25rem;
  width: min(100% - 1rem, 46rem);
  padding: 0.75rem 0.75rem 0.75rem 1rem;
  transform: translateX(-50%);
  font-family: var(--font-readout);
  color: var(--pn-ink);
  background-color: var(--pn-enamel);
  border: 2px solid var(--pn-ink);
  box-shadow: var(--shadow-soft-lg);
}

/* The landing's floating rail sits at the foot: stand just above it. */
html:has(.rail-wrap) .mfk-consent {
  bottom: calc(var(--rail-h) + 0.25rem + env(safe-area-inset-bottom));
}

.mfk-consent-text {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.45;
  text-wrap: pretty;
}

.mfk-consent-text strong {
  font-weight: 700;
}

.mfk-consent-keys {
  display: flex;
  flex-shrink: 0;
  gap: 0.5rem;
}

.mfk-consent-key {
  min-height: 44px;
  padding: 0.6rem 1rem;
}

@media (max-width: 600px) {
  .mfk-consent {
    flex-direction: column;
    align-items: stretch;
    padding: 0.625rem 0.75rem;
  }

  .mfk-consent-text {
    font-size: 0.75rem;
  }

  .mfk-consent-key {
    flex: 1;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .mfk-consent {
    animation: mfk-consent-in 240ms var(--ease-out) both;
  }
}

@keyframes mfk-consent-in {
  from { opacity: 0; transform: translate(-50%, 0.5rem); }
}

html[data-motion="paused"] .mfk-consent {
  animation: none;
}
</style>
