<script setup lang="ts">
const props = withDefaults(defineProps<{
  shape?: 'line' | 'block' | 'card' | 'row' | 'circle'
  lines?: number
  width?: number
  height?: number
}>(), { shape: 'line', lines: 1 })

const lineCount = computed(() => Number.isFinite(props.lines) ? Math.max(1, Math.floor(props.lines)) : 1)
const singleLine = computed(() => props.shape === 'line' && lineCount.value === 1)
const width = computed(() => props.width ?? (props.shape === 'circle' ? props.height : undefined))
const size = computed(() => ({
  inlineSize: width.value === undefined ? undefined : `${width.value}rem`,
  blockSize: props.height === undefined ? undefined : `${props.height}rem`,
}))
</script>

<template>
  <!-- Match the final footprint. Set aria-busy on the content region and put a
       visually-hidden role="status" with "Loading <thing>…" next to it. -->
  <span
    aria-hidden="true"
    class="loading-skeleton"
    :class="[
      `loading-skeleton--${shape}`,
      {
        'loading-skeleton-fill': shape === 'circle' || shape === 'block' || singleLine,
        'loading-skeleton-line': singleLine,
      },
    ]"
    :style="size"
  >
    <span v-if="shape === 'row'" class="loading-skeleton-avatar loading-skeleton-fill" />
    <span v-if="(shape === 'line' && !singleLine) || shape === 'row' || shape === 'card'" class="loading-skeleton-lines">
      <span v-for="line in lineCount" :key="line" class="loading-skeleton-line loading-skeleton-fill" />
    </span>
  </span>
</template>

<style>
.loading-skeleton {
  display: grid;
  inline-size: 100%;
  max-inline-size: 100%;
  min-inline-size: 0;
}

.loading-skeleton-lines {
  display: grid;
  align-content: start;
  gap: 0.5rem;
  min-block-size: 0;
}

.loading-skeleton-line {
  min-block-size: 0;
  block-size: 0.75rem;
  border-radius: 99rem;
}

.loading-skeleton-lines .loading-skeleton-line:not(:only-child):last-child { inline-size: 65%; }
.loading-skeleton--block { min-block-size: 1rem; }

.loading-skeleton--card {
  align-content: start;
  gap: 0.75rem;
  padding: 1rem;
  border: 0.0625rem solid color-mix(in srgb, currentColor 20%, transparent);
}

.loading-skeleton--row {
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.75rem;
}

.loading-skeleton--circle,
.loading-skeleton-avatar {
  inline-size: 2.75rem;
  aspect-ratio: 1;
  border-radius: 50%;
}

.loading-skeleton-fill {
  position: relative;
  overflow: hidden;
}

.loading-skeleton-fill::before,
.loading-skeleton-fill::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
}

.loading-skeleton-fill::before {
  background: currentColor;
  opacity: 0.12;
}

.loading-skeleton-fill::after {
  background: linear-gradient(105deg, transparent 28%, currentColor 50%, transparent 72%);
  opacity: 0.16;
  display: none;
}

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .loading-skeleton-fill::after {
    display: block;
    animation: loading-skeleton-sweep 1.8s ease-in-out infinite;
  }
}

@keyframes loading-skeleton-sweep {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}
</style>
