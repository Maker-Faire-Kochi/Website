<script setup lang="ts">
import HeroLeaders from '~/components/hero/HeroLeaders.vue'
import { heroKeepOut } from '~/three/core/signal'

/** Key to the drawing: the cast, then what the two signal colours mean. */
const parts: { n?: string, swatch?: string, label: string }[] = [
  { n: '01', label: 'Makey' },
  { n: '02', label: 'Duck walker' },
  { n: '03', label: 'Wheel-legged balancer' },
  { n: '04', label: 'Robot dog' },
  { swatch: 'red', label: 'Drive · motors & wheels' },
  { swatch: 'cyan', label: 'Selected robot' },
]

const STACKED = '(max-width: 900px), (max-height: 600px)'
type Rect = { x0: number, x1: number, y0: number, y1: number }
const phone = ref(false)
const copy = ref<HTMLElement | null>(null)
const under = ref<HTMLElement | null>(null)
let mq: MediaQueryList | null = null
let ro: ResizeObserver | null = null
let measureRaf = 0

function sameRects(a: Rect[], b: Rect[]) {
  return a.length === b.length && a.every((r, i) => {
    const o = b[i]!
    return Math.abs(r.x0 - o.x0) < 0.002 && Math.abs(r.x1 - o.x1) < 0.002 && Math.abs(r.y0 - o.y0) < 0.002 && Math.abs(r.y1 - o.y1) < 0.002
  })
}

function measureFocus() {
  measureRaf = 0
  phone.value = Boolean(mq?.matches)
  const slot = copy.value?.closest('.hero-main')?.querySelector<HTMLElement>('.hero-stage')
  const s = slot?.getBoundingClientRect()
  const rects: Rect[] = []
  const add = (r: { left: number, right: number, top: number, bottom: number }, fixed = false) => {
    if (!s || r.right - r.left < 1 || r.bottom - r.top < 1) return
    const top = fixed ? s.top + window.scrollY : s.top
    rects.push({ x0: (r.left - s.left) / s.width, x1: (r.right - s.left) / s.width, y0: (r.top - top) / s.height, y1: (r.bottom - top) / s.height })
  }
  if (s && s.width > 0 && s.height > 0 && !phone.value && copy.value) {
    const [logo, ...words] = [...copy.value.children] as HTMLElement[]
    if (logo) add(logo.getBoundingClientRect())
    const b = words.map(w => w.getBoundingClientRect()).filter(r => r.width > 0)
    if (b.length) add({ left: Math.min(...b.map(r => r.left)), right: Math.max(...b.map(r => r.right)), top: Math.min(...b.map(r => r.top)), bottom: Math.max(...b.map(r => r.bottom)) })
    for (const el of [under.value]) {
      if (el) add(el.getBoundingClientRect())
    }
    const rail = document.querySelector<HTMLElement>('#primary-nav')
    if (rail) add(rail.getBoundingClientRect(), true)
  }
  if (sameRects(rects, heroKeepOut.rects)) return
  heroKeepOut.rects = rects
  heroKeepOut.version++
}

function scheduleMeasure() {
  if (!measureRaf) measureRaf = requestAnimationFrame(measureFocus)
}

onMounted(() => {
  mq = window.matchMedia(STACKED)
  measureFocus()
  mq.addEventListener('change', scheduleMeasure)
  window.addEventListener('resize', scheduleMeasure, { passive: true })
  document.fonts?.addEventListener('loadingdone', scheduleMeasure)
  document.fonts?.ready.then(scheduleMeasure)
  ro = new ResizeObserver(scheduleMeasure)
  for (const el of [copy.value, under.value]) if (el) ro.observe(el)
})

onUnmounted(() => {
  cancelAnimationFrame(measureRaf)
  mq?.removeEventListener('change', scheduleMeasure)
  window.removeEventListener('resize', scheduleMeasure)
  document.fonts?.removeEventListener('loadingdone', scheduleMeasure)
  ro?.disconnect()
  heroKeepOut.rects = []
  heroKeepOut.version++
})

useState('hero-save-data', () => useRequestHeaders(['save-data'])['save-data'] === 'on')

const stage = ref<{ action: (name: string) => string | null } | null>(null)
const status = ref('')

async function announce(text: string) {
  status.value = ''
  await nextTick()
  status.value = text
}

const EGG_STATUS: Record<string, string> = {
  'dance': 'The robots are dancing.',
  'conga': 'Conga line!',
  'party': 'Party mode.',
  'line-up': 'The robots line up and take a bow.',
  'sleep': 'The robots have dozed off. Move the pointer to wake them.',
}
const { onLogoClick } = useEasterEggs((egg) => {
  const out = stage.value?.action(egg)
  if (out) announce(EGG_STATUS[egg] ?? out)
})
</script>

<template>
  <section id="top" class="hero field field-yellow" aria-labelledby="hero-title">
    <div class="hero-main">
      <ThreeSceneSlot
        ref="stage"
        scene="hero"
        poster="/img/scenes/hero"
        poster-alt="Makey the Maker Faire robot, duck-style walking robots, a wheel-legged balancer and a robot dog, built from slotted beams, playing on a test mat."
        class="hero-stage"
        input-host=".hero"
        priority
        phone-media="(max-width: 900px), (max-height: 600px)"
        poster-position="73% 50%"
      />
      <HeroLeaders />

      <div class="hero-grid">
        <div ref="copy" class="hero-copy" data-scene-ignore>
          <picture class="hero-logo" @click="onLogoClick">
            <source srcset="/img/logo/mf-kochi-long@2x.webp 2x, /img/logo/mf-kochi-long.webp 1x" type="image/webp" />
            <img
              src="/img/logo/mf-kochi-long.png"
              width="320"
              height="53"
              alt="Maker Faire Kochi"
              decoding="async"
            />
          </picture>

          <h1 id="hero-title" class="hero-title display">
            <BitsSplitText :lines="['Make with', 'Makey.']" :delay="1050" />
          </h1>
          <p class="hero-claim lede">Online build sprint.</p>

          <p class="copy hero-def">
            Four weeks. Four real problems. Build one, document it in the open,
            earn your stamp. Leading into Maker Faire Kochi 2027.
          </p>

          <dl class="hero-facts">
            <div class="fact">
              <dt class="label">When</dt>
              <dd>
                <time datetime="2026-12-21">21 December</time>&ndash;<time datetime="2027-01-20">20 January</time>
              </dd>
            </div>
            <div class="fact">
              <dt class="label">Where</dt>
              <dd><span class="fact-underline">Online</span>, with offline build days at TinkerSpace, Kochi &amp; Calicut</dd>
            </div>
            <div class="fact">
              <dt class="label">Entry</dt>
              <dd>Free</dd>
            </div>
          </dl>

          <div class="hero-actions">
            <NuxtLink to="/makewithmakey/register" class="key key-red">Register</NuxtLink>
            <a href="#what" class="key">Learn More</a>
          </div>
        </div>
      </div>

      <div ref="under" class="hero-under" data-scene-ignore>
        <ul class="hero-key" aria-label="Key to the drawing">
          <li v-for="p in parts" :key="p.label">
            <span v-if="p.n" class="key-n">{{ p.n }}</span>
            <span v-else class="key-swatch" :class="`is-${p.swatch}`" aria-hidden="true" />
            {{ p.label }}
          </li>
        </ul>
      </div>
      <p class="visually-hidden" aria-live="polite">{{ status }}</p>
    </div>
  </section>
</template>

<style scoped>
/* The playground is the whole first screen; the words float on its left. */
.hero {
  --hero-gutter: clamp(1.25rem, 4vw, 4rem);
  padding: 0;
}

.hero-main {
  height: 100vh;
  height: 100svh;
  min-height: 600px;
}

.hero-stage {
  position: absolute;
  inset: 0;
}

/* The page gutter, not the 1320px wrap: on a wide screen the words keep to the
   left edge and the robots get everything to their right. */
.hero-grid {
  height: 100%;
  display: flex;
  align-items: stretch;
  padding-inline: var(--hero-gutter);
  pointer-events: none;
}

/* No ground of its own: the robots treat the words as walls (heroKeepOut). */
.hero-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: safe center;
  width: min(42%, 38rem);
  /* Clear of the floating nav at the bottom. */
  padding: clamp(1.25rem, 2.5vw, 2rem) 0 calc(var(--rail-h) + 1.25rem);
  pointer-events: auto;
}

.hero-logo {
  display: block;
  margin-bottom: auto;
}

.hero-logo img {
  display: block;
  width: min(13.75rem, 60vw);
  height: auto;
}

.hero-title {
  margin-top: clamp(1rem, 4vh, 3rem);
  font-size: clamp(2.2rem, min(3.9vw, 8.5vh), 3.75rem);
}

.hero-claim {
  margin-top: 1rem;
  color: var(--pn-ink);
}

.hero-def {
  margin-top: 0.9rem;
  max-width: 48ch;
  font-size: 1rem;
  line-height: 1.6;
}

/* The facts: a ruled row of three, the values in the display face. */
.hero-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem 1.75rem;
  margin: 1.4rem 0 0;
  padding-top: 1rem;
  border-top: 2px solid var(--field-blue);
}

.fact dt {
  color: var(--pn-label);
}

.fact dd {
  margin: 0.3rem 0 0;
  font-family: var(--font-panel);
  font-size: clamp(1rem, 1.35vw, 1.25rem);
  line-height: 1.2;
  color: var(--field-blue);
}

.fact-underline {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 0.2em;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 1.5rem 0 auto;
}

/* Clear of the floating nav, which now sits over the playground's lower edge. */
.hero-under {
  position: absolute;
  right: var(--hero-gutter);
  bottom: calc(var(--rail-h) + 1.5rem);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.6rem;
  max-width: 54%;
  padding: 0.75rem 0.9rem;
}

.hero-key {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.4rem 1.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-readout);
  font-weight: 600;
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.hero-key li {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.key-n {
  display: inline-grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 2px solid var(--field-blue);
  border-radius: 50%;
  font-size: 0.6875rem;
  letter-spacing: 0;
}

.key-swatch {
  width: 1.4rem;
  height: 0.45rem;
}

.key-swatch.is-red { background: var(--color-red); }
.key-swatch.is-cyan { background: var(--color-cyan); }

@media (max-width: 900px), (max-height: 600px) {
  .hero {
    height: auto;
    min-height: 0;
  }

  .hero-main {
    display: flex;
    flex-direction: column;
    height: auto;
    min-height: 0;
  }

  .hero-grid {
    order: 1;
    height: auto;
  }

  .hero-copy {
    width: auto;
    padding: 1.25rem 0 1.5rem;
  }

  .hero-logo {
    margin-bottom: 0;
  }

  .hero-actions {
    margin-bottom: 0;
  }

  .hero-grid,
  .hero-copy {
    display: contents;
  }

  .hero-copy > * {
    margin-inline: var(--hero-gutter);
  }

  .hero-logo {
    order: 1;
    margin-top: 1.25rem;
  }

  .hero-title { order: 2; }
  .hero-claim { order: 3; }
  .hero-facts { order: 4; }

  .hero-def {
    order: 6;
    margin-top: 1rem;
  }

  .hero-actions {
    order: 7;
    margin-bottom: 0.5rem;
  }

  .hero-stage {
    order: 5;
    position: relative;
    inset: auto;
    height: min(68svh, 80vw);
    min-height: 260px;
    margin-top: 0.5rem;
  }

  .hero-under {
    order: 8;
    position: static;
    align-items: flex-start;
    max-width: none;
    padding: 0.75rem var(--hero-gutter) 1.5rem;
  }

  .hero-key {
    justify-content: flex-start;
  }
}
</style>
