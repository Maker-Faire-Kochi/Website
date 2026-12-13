<script setup lang="ts">
// The closed passport's front cover: textured campaign-blue board, gold-foil
// crest, title and the chip symbol. Decorative only (the book carries every
// fact), so the whole cover is aria-hidden by its parent. Motion lives in
// MakerPassportBook.vue's unscoped block (ppb- prefix).
const id = useId()
const foil = `ppb-foil-${id}`
// A twelve-tooth gear with the crest's well cut out of it (even-odd).
const GEAR = 'M28.2 5.77L29.45 1.61L34.55 1.61L35.8 5.77L41.82 7.39L44.99 4.4L49.41 6.95L48.41 11.19L52.81 15.59L57.05 14.59L59.6 19.01L56.61 22.18L58.23 28.2L62.39 29.45L62.39 34.55L58.23 35.8L56.61 41.82L59.6 44.99L57.05 49.41L52.81 48.41L48.41 52.81L49.41 57.05L44.99 59.6L41.82 56.61L35.8 58.23L34.55 62.39L29.45 62.39L28.2 58.23L22.18 56.61L19.01 59.6L14.59 57.05L15.59 52.81L11.19 48.41L6.95 49.41L4.4 44.99L7.39 41.82L5.77 35.8L1.61 34.55L1.61 29.45L5.77 28.2L7.39 22.18L4.4 19.01L6.95 14.59L11.19 15.59L15.59 11.19L14.59 6.95L19.01 4.4L22.18 7.39Z'
  + 'M32 9a23 23 0 1 1 0 46a23 23 0 1 1 0-46Z'
</script>

<template>
  <div class="ppb-cover-face">
    <span class="ppb-cover-rule" />
    <svg class="ppb-crest" viewBox="0 0 64 64" focusable="false">
      <defs>
        <linearGradient :id="foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#FFF3B0" />
          <stop offset="0.32" stop-color="#E2B93B" />
          <stop offset="0.55" stop-color="#FFE98A" />
          <stop offset="0.78" stop-color="#B8871C" />
          <stop offset="1" stop-color="#F2D36B" />
        </linearGradient>
      </defs>
      <path :d="GEAR" fill-rule="evenodd" :fill="`url(#${foil})`" />
      <circle cx="32" cy="32" r="19.5" fill="none" :stroke="`url(#${foil})`" stroke-width="1" stroke-dasharray="1.4 1.6" />
      <!-- Makey's "M": two posts and a valley, cut like a foil die. -->
      <path d="M21.5 42V22h5l5.5 8.6L37.5 22h5v20h-4.6V30.2L32 39l-5.9-8.8V42Z" :fill="`url(#${foil})`" />
      <circle cx="32" cy="16.2" r="1.6" :fill="`url(#${foil})`" />
      <circle cx="32" cy="47.8" r="1.6" :fill="`url(#${foil})`" />
    </svg>
    <span class="ppb-cover-ml" lang="ml">മേക്കർ പാസ്‌പോർട്ട്</span>
    <span class="ppb-cover-title">Maker<br>Passport</span>
    <span class="ppb-cover-sub">Make with Makey <span>·</span> Maker Faire Kochi 2027</span>
    <!-- The ePassport chip symbol. -->
    <svg class="ppb-chip" viewBox="0 0 40 26" focusable="false">
      <rect x="1" y="1" width="38" height="24" rx="1" />
      <circle cx="20" cy="13" r="6.5" />
      <path d="M1 10.5h12.6M26.4 10.5H39M1 15.5h12.6M26.4 15.5H39" />
    </svg>
    <span class="ppb-cover-sheen" />
    <span class="ppb-cover-shade" />
  </div>
</template>

<style scoped>
.ppb-cover-face {
  container-type: inline-size;
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(0.625rem, 4cqi, 1.25rem);
  overflow: hidden;
  padding: 20% 8% 12%;
  border-radius: inherit;
  /* Deep campaign blue board: darker at the spine, a linen weave and a fine grain. */
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E"),
    repeating-linear-gradient(0deg, rgb(255 255 255 / 0.035) 0 0.0625rem, transparent 0.0625rem 0.1875rem),
    repeating-linear-gradient(90deg, rgb(8 4 60 / 0.09) 0 0.0625rem, transparent 0.0625rem 0.1875rem),
    linear-gradient(to right, #1B0E9A, #2414C2 0.75rem, #2B19D9 4rem, #2716C9),
    #2414C2;
  box-shadow: inset 0 0 0 0.0625rem rgb(255 255 255 / 0.08), inset -0.375rem 0 0.75rem -0.5rem rgb(0 0 0 / 0.35);
  color: #F2D36B;
  text-align: center;
  backface-visibility: hidden;
}

/* The board's hinge line, pressed in beside the spine. */
.ppb-cover-rule {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 1.125rem;
  inline-size: 0.125rem;
  background: linear-gradient(to right, rgb(0 0 0 / 0.28), rgb(255 255 255 / 0.1));
}

.ppb-crest { inline-size: min(7rem, 32cqi); filter: drop-shadow(0 0.0625rem 0 rgb(0 0 0 / 0.35)); }

/* Gold foil, hot-stamped: solid gold pressed into the board (a dark lip
   above, a light one below); the sheen band does the shine. */
.ppb-cover-title,
.ppb-cover-sub {
  color: #EBC757;
  text-shadow: 0 -0.0625rem 0 rgb(0 0 0 / 0.35), 0 0.0625rem 0 rgb(255 240 190 / 0.25);
  text-transform: uppercase;
}

.ppb-cover-title {
  font: 400 min(3rem, 13cqi) / var(--lh-display) var(--font-panel);
  letter-spacing: 0.05em;
}

.ppb-cover-ml {
  margin-block-end: -0.25em;
  color: #EBC757;
  font: 600 min(1.125rem, 6cqi) / 1.3 var(--font-malayalam);
  text-shadow: 0 -0.0625rem 0 rgb(0 0 0 / 0.35), 0 0.0625rem 0 rgb(255 240 190 / 0.25);
}

.ppb-cover-sub {
  max-inline-size: 20rem;
  font-size: min(0.8125rem, 3.8cqi);
  font-weight: 700;
  letter-spacing: 0.14em;
  line-height: 1.5;
}

.ppb-chip {
  inline-size: min(3rem, 14cqi);
  margin-block-start: auto;
  fill: none;
  stroke: #E2B93B;
  stroke-width: 1.6;
}

/* A band of light that crosses the foil as the cover lifts. */
.ppb-cover-sheen {
  position: absolute;
  inset: -10% -60%;
  background: linear-gradient(105deg, transparent 38%, rgb(255 248 214 / 0.16) 48%, rgb(255 255 255 / 0.05) 54%, transparent 62%);
  opacity: 0;
  pointer-events: none;
}

/* The cover darkens toward the spine as it rises off the page. */
.ppb-cover-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, rgb(10 6 60 / 0.65), rgb(10 6 60 / 0.2) 70%, transparent);
  opacity: 0;
  pointer-events: none;
}
</style>
